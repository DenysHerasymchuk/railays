//! Read-only JSON API over the CSV files that db_export writes to S3
//! (export/<name>/dt=YYYY-MM-DD/<name>.csv).
//!
//! Runs as a Lambda behind a Function URL on AWS, or as a local server for development.

use std::{
    collections::{BTreeMap, BTreeSet},
    env,
};

use aws_sdk_s3::Client;
use axum::{
    extract::State,
    http::{header::CACHE_CONTROL, HeaderValue, Method, StatusCode},
    routing::get,
    Json, Router,
};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use tower_http::{cors::{Any, CorsLayer}, set_header::SetResponseHeaderLayer};

#[derive(Clone)]
struct App {
    s3: Client,
    bucket: String,
}

type ApiError = (StatusCode, String);
type ApiResult<T> = Result<Json<T>, ApiError>;

/// Logs the real error and gives the client a generic one, so bucket names and AWS details stay private.
fn fail<E: std::fmt::Display>(e: E) -> ApiError {
    eprintln!("api error: {e}");
    (StatusCode::INTERNAL_SERVER_ERROR, "internal error".to_string())
}

// ---------- rows as they appear in the CSV files ----------

#[derive(Deserialize)]
struct Departure {
    station_id: String,
    vehicle_id: String,
    scheduled_time_utc: String,
    delay_s: Option<f64>,
    canceled: Option<u8>,
    occupancy: Option<String>,
}

#[derive(Deserialize)]
struct Station {
    station_id: String,
    name: String,
    latitude: Option<f64>,
    longitude: Option<f64>,
}

#[derive(Deserialize)]
struct Vehicle {
    vehicle_id: String,
    vehicle_type: Option<String>,
}

#[derive(Deserialize)]
struct WeatherHour {
    station_id: String,
    hour_utc: String,
    temperature_2m: Option<f64>,
    precipitation: Option<f64>,
    wind_speed_10m: Option<f64>,
}

// ---------- JSON the website receives ----------

/// Delay statistics of a group of departures, in minutes.
#[derive(Serialize, PartialEq, Debug)]
struct Stats {
    n: u32,
    mean_min: f64,
    median_min: f64,
    p90_min: f64,
}

#[derive(Serialize)]
struct HourRow {
    hour_utc: u32,
    #[serde(flatten)]
    stats: Stats,
    cancellations: u32,
}

#[derive(Serialize)]
struct DayRow {
    day: String,
    #[serde(flatten)]
    stats: Stats,
}

#[derive(Serialize)]
struct TypeRow {
    vehicle_type: String,
    #[serde(flatten)]
    stats: Stats,
    late5_pct: f64,
}

#[derive(Serialize, PartialEq, Debug)]
struct Bin {
    from_min: i32,
    count: u32,
}

#[derive(Serialize, PartialEq, Debug)]
struct RainPoint {
    precipitation: f64,
    delay_min: f64,
    n: u32,
}

#[derive(Serialize)]
struct Cell {
    station: String,
    hour_utc: u32,
    avg_delay_min: f64,
    n: u32,
}

/// One departure with its station name, train type and the weather of its hour, for the page to filter and aggregate itself.
#[derive(Serialize)]
struct DepartureOut {
    station: String,
    lat: Option<f64>,
    lon: Option<f64>,
    vehicle_type: String,
    time_utc: String,
    delay_min: f64,
    canceled: bool,
    occupancy: Option<String>,
    precip: Option<f64>,
    wind: Option<f64>,
    temp: Option<f64>,
}

#[derive(Serialize)]
struct Summary {
    #[serde(flatten)]
    stats: Stats,
    p95_min: f64,
    max_min: f64,
    on_time_pct: f64,
    late5_pct: f64,
    cancel_pct: f64,
    stations: u32,
    days: u32,
    first_scheduled_utc: String,
    last_scheduled_utc: String,
}

// ---------- S3 access ----------

/// Reads the newest export/<name>/.../<name>.csv from the bucket and parses every row as T.
/// db_export writes the whole table on each run, so the newest file holds all the data.
async fn latest_csv<T: DeserializeOwned>(app: &App, name: &str) -> Result<Vec<T>, ApiError> {
    let mut keys: Vec<String> = Vec::new();
    let mut pages = app
        .s3
        .list_objects_v2()
        .bucket(&app.bucket)
        .prefix(format!("export/{name}/"))
        .into_paginator()
        .send();

    while let Some(page) = pages.next().await {
        let page = page.map_err(fail)?;
        keys.extend(
            page.contents()
                .iter()
                .filter_map(|o| o.key())
                .filter(|k| k.ends_with(".csv"))
                .map(String::from),
        );
    }

    keys.sort();
    let key = keys
        .pop()
        .ok_or((StatusCode::NOT_FOUND, format!("no export/{name}/ files yet")))?;

    let body = app
        .s3
        .get_object()
        .bucket(&app.bucket)
        .key(&key)
        .send()
        .await
        .map_err(fail)?
        .body
        .collect()
        .await
        .map_err(fail)?
        .into_bytes();

    csv::Reader::from_reader(body.as_ref())
        .deserialize()
        .collect::<Result<Vec<T>, _>>()
        .map_err(fail)
}

// ---------- statistics (pure functions, tested below) ----------

fn round(x: f64, places: i32) -> f64 {
    let k = 10f64.powi(places);
    (x * k).round() / k
}

/// The p-th percentile (0 to 1) of an ascending list, interpolating between neighbours.
fn percentile(sorted: &[f64], p: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    let pos = p * (sorted.len() - 1) as f64;
    let (lo, hi) = (pos.floor() as usize, pos.ceil() as usize);
    sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo as f64)
}

/// Count, mean, median and 90th percentile of delays in minutes. None for an empty list.
fn stats(values: &[f64]) -> Option<Stats> {
    if values.is_empty() {
        return None;
    }
    let mut v = values.to_vec();
    v.sort_by(f64::total_cmp);
    Some(Stats {
        n: v.len() as u32,
        mean_min: round(v.iter().sum::<f64>() / v.len() as f64, 2),
        median_min: round(percentile(&v, 0.5), 2),
        p90_min: round(percentile(&v, 0.9), 2),
    })
}

/// Collects delays (minutes) per key.
fn group<K: Ord>(items: impl Iterator<Item = (K, f64)>) -> BTreeMap<K, Vec<f64>> {
    let mut m: BTreeMap<K, Vec<f64>> = BTreeMap::new();
    for (k, v) in items {
        m.entry(k).or_default().push(v);
    }
    m
}

/// Share of values for which `pred` holds, as a percentage with one decimal.
fn pct(values: &[f64], pred: impl Fn(f64) -> bool) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    round(100.0 * values.iter().filter(|v| pred(**v)).count() as f64 / values.len() as f64, 1)
}

/// Counts departures per whole-minute bin. Delays are clipped to -5..30 minutes
/// so a few extreme values do not stretch the axis.
fn histogram(delays_s: &[f64]) -> Vec<Bin> {
    let mut counts = vec![0u32; 35];

    for d in delays_s {
        let minute = (d / 60.0).floor().clamp(-5.0, 29.0) as i32;
        counts[(minute + 5) as usize] += 1;
    }

    counts
        .into_iter()
        .enumerate()
        .map(|(i, count)| Bin { from_min: i as i32 - 5, count })
        .collect()
}

/// The hour of day from "YYYY-MM-DD HH:MM:SS".
fn hour_of(ts: &str) -> Option<u32> {
    ts.get(11..13)?.parse().ok()
}

/// "YYYY-MM-DD HH" of a timestamp: the key that joins a departure to its weather hour.
fn hour_key(ts: &str) -> Option<&str> {
    ts.get(..13)
}

/// Mean delay per station and hour, joined with that hour's precipitation.
/// Points without a weather row, or without a measured precipitation value, are dropped.
fn rain_points(deps: &[Departure], weather: &[WeatherHour]) -> Vec<RainPoint> {
    let rain: BTreeMap<(&str, &str), f64> = weather
        .iter()
        .filter_map(|w| Some(((w.station_id.as_str(), hour_key(&w.hour_utc)?), w.precipitation?)))
        .collect();

    let by_cell = group(deps.iter().filter_map(|d| {
        let key = (d.station_id.as_str(), hour_key(&d.scheduled_time_utc)?);
        rain.contains_key(&key).then_some((key, d.delay_s? / 60.0))
    }));

    by_cell
        .into_iter()
        .map(|(key, delays)| RainPoint {
            precipitation: rain[&key],
            delay_min: round(delays.iter().sum::<f64>() / delays.len() as f64, 2),
            n: delays.len() as u32,
        })
        .collect()
}

fn delays_min(deps: &[Departure]) -> Vec<f64> {
    deps.iter().filter_map(|d| d.delay_s).map(|s| s / 60.0).collect()
}

// ---------- endpoints ----------

async fn departures(State(app): State<App>) -> ApiResult<Vec<DepartureOut>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let stations: Vec<Station> = latest_csv(&app, "station").await?;
    let vehicles: Vec<Vehicle> = latest_csv(&app, "vehicle").await?;
    let weather: Vec<WeatherHour> = latest_csv(&app, "weather_hour").await?;
    Ok(Json(join_departures(&deps, &stations, &vehicles, &weather)))
}

/// Departures with station name, train type and weather attached. Missing parts become "other" or None.
fn join_departures(
    deps: &[Departure],
    stations: &[Station],
    vehicles: &[Vehicle],
    weather: &[WeatherHour],
) -> Vec<DepartureOut> {
    let names: BTreeMap<&str, &Station> = stations.iter().map(|s| (s.station_id.as_str(), s)).collect();
    let kinds: BTreeMap<&str, &str> = vehicles
        .iter()
        .filter_map(|v| Some((v.vehicle_id.as_str(), v.vehicle_type.as_deref()?)))
        .collect();
    let wx: BTreeMap<(&str, &str), &WeatherHour> = weather
        .iter()
        .filter_map(|w| Some(((w.station_id.as_str(), hour_key(&w.hour_utc)?), w)))
        .collect();

    deps.iter()
        .filter_map(|d| {
            let w = wx.get(&(d.station_id.as_str(), hour_key(&d.scheduled_time_utc)?));
            let st = names.get(d.station_id.as_str()).copied();
            Some(DepartureOut {
                station: st.map_or(d.station_id.as_str(), |s| s.name.as_str()).to_string(),
                lat: st.and_then(|s| s.latitude),
                lon: st.and_then(|s| s.longitude),
                vehicle_type: kinds.get(d.vehicle_id.as_str()).copied().unwrap_or("other").to_string(),
                time_utc: d.scheduled_time_utc.get(..16)?.to_string(),
                delay_min: round(d.delay_s? / 60.0, 2),
                canceled: d.canceled == Some(1),
                occupancy: d.occupancy.clone(),
                precip: w.and_then(|w| w.precipitation),
                wind: w.and_then(|w| w.wind_speed_10m),
                temp: w.and_then(|w| w.temperature_2m),
            })
        })
        .collect()
}

async fn summary(State(app): State<App>) -> ApiResult<Summary> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let mut v = delays_min(&deps);
    let base = stats(&v).ok_or((StatusCode::NOT_FOUND, "no departures yet".to_string()))?;
    v.sort_by(f64::total_cmp);

    let times: Vec<&str> = deps.iter().map(|d| d.scheduled_time_utc.as_str()).collect();
    let days: BTreeSet<&str> = times.iter().filter_map(|t| t.get(..10)).collect();
    let canceled = deps.iter().filter(|d| d.canceled == Some(1)).count();

    Ok(Json(Summary {
        stats: base,
        p95_min: round(percentile(&v, 0.95), 2),
        max_min: round(v.last().copied().unwrap_or(0.0), 2),
        on_time_pct: pct(&v, |m| m < 1.0),
        late5_pct: pct(&v, |m| m >= 5.0),
        cancel_pct: round(100.0 * canceled as f64 / deps.len() as f64, 1),
        stations: deps.iter().map(|d| d.station_id.as_str()).collect::<BTreeSet<_>>().len() as u32,
        days: days.len() as u32,
        first_scheduled_utc: times.iter().min().unwrap_or(&"").to_string(),
        last_scheduled_utc: times.iter().max().unwrap_or(&"").to_string(),
    }))
}

async fn delay_by_hour(State(app): State<App>) -> ApiResult<Vec<HourRow>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let cancels = group(deps.iter().filter_map(|d| Some((hour_of(&d.scheduled_time_utc)?, f64::from(d.canceled.unwrap_or(0))))));
    let rows = group(deps.iter().filter_map(|d| Some((hour_of(&d.scheduled_time_utc)?, d.delay_s? / 60.0))))
        .into_iter()
        .filter_map(|(hour_utc, v)| {
            Some(HourRow {
                hour_utc,
                stats: stats(&v)?,
                cancellations: cancels.get(&hour_utc).map_or(0, |c| c.iter().sum::<f64>() as u32),
            })
        })
        .collect();
    Ok(Json(rows))
}

async fn delay_per_day(State(app): State<App>) -> ApiResult<Vec<DayRow>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let rows = group(deps.iter().filter_map(|d| Some((d.scheduled_time_utc.get(..10)?.to_string(), d.delay_s? / 60.0))))
        .into_iter()
        .filter_map(|(day, v)| Some(DayRow { day, stats: stats(&v)? }))
        .collect();
    Ok(Json(rows))
}

async fn delay_by_type(State(app): State<App>) -> ApiResult<Vec<TypeRow>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let vehicles: Vec<Vehicle> = latest_csv(&app, "vehicle").await?;
    let kinds: BTreeMap<&str, &str> = vehicles
        .iter()
        .filter_map(|v| Some((v.vehicle_id.as_str(), v.vehicle_type.as_deref()?)))
        .collect();

    let rows = group(deps.iter().filter_map(|d| {
        let kind = kinds.get(d.vehicle_id.as_str()).copied().unwrap_or("other");
        Some((kind.to_string(), d.delay_s? / 60.0))
    }))
    .into_iter()
    .filter_map(|(vehicle_type, v)| {
        Some(TypeRow { vehicle_type, late5_pct: pct(&v, |m| m >= 5.0), stats: stats(&v)? })
    })
    .collect();
    Ok(Json(rows))
}

async fn rain_vs_delay(State(app): State<App>) -> ApiResult<Vec<RainPoint>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let weather: Vec<WeatherHour> = latest_csv(&app, "weather_hour").await?;
    Ok(Json(rain_points(&deps, &weather)))
}

async fn delay_distribution(State(app): State<App>) -> ApiResult<Vec<Bin>> {
    let rows: Vec<Departure> = latest_csv(&app, "departure").await?;
    let delays: Vec<f64> = rows.iter().filter_map(|r| r.delay_s).collect();
    Ok(Json(histogram(&delays)))
}

async fn delay_heatmap(State(app): State<App>) -> ApiResult<Vec<Cell>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let stations: Vec<Station> = latest_csv(&app, "station").await?;
    let names: BTreeMap<&str, &str> =
        stations.iter().map(|s| (s.station_id.as_str(), s.name.as_str())).collect();

    let cells = group(deps.iter().filter_map(|d| {
        let name = names.get(d.station_id.as_str()).copied().unwrap_or(d.station_id.as_str());
        Some(((name.to_string(), hour_of(&d.scheduled_time_utc)?), d.delay_s? / 60.0))
    }))
    .into_iter()
    .filter_map(|((station, hour_utc), v)| {
        let s = stats(&v)?;
        Some(Cell { station, hour_utc, avg_delay_min: s.mean_min, n: s.n })
    })
    .collect();
    Ok(Json(cells))
}

async fn health() -> &'static str {
    "ok"
}

#[tokio::main]
async fn main() -> Result<(), lambda_http::Error> {
    let config = aws_config::load_defaults(aws_config::BehaviorVersion::latest()).await;
    let app = App { s3: Client::new(&config), bucket: env::var("BUCKET")? };

    // shortcut: any origin may read, because the data is public and read-only; limit it to the site's origin if it ever holds personal data
    let cors = CorsLayer::new().allow_origin(Any).allow_methods([Method::GET]);
    // The export changes once a day, so a minute of caching is safe and spares S3.
    let cache = SetResponseHeaderLayer::overriding(CACHE_CONTROL, HeaderValue::from_static("public, max-age=60"));

    let router = Router::new()
        .route("/api/health", get(health))
        .route("/api/departures", get(departures))
        .route("/api/summary", get(summary))
        .route("/api/delay-by-hour", get(delay_by_hour))
        .route("/api/delay-per-day", get(delay_per_day))
        .route("/api/delay-by-type", get(delay_by_type))
        .route("/api/rain-vs-delay", get(rain_vs_delay))
        .route("/api/delay-distribution", get(delay_distribution))
        .route("/api/delay-heatmap", get(delay_heatmap))
        .with_state(app)
        .layer(cache)
        .layer(cors);

    // Lambda sets this variable; without it we are on a laptop
    if env::var("AWS_LAMBDA_RUNTIME_API").is_ok() {
        lambda_http::run(router).await
    } else {
        // Loopback by default; a container sets BIND_ADDR=0.0.0.0:3000 so the published port reaches it.
        let addr = env::var("BIND_ADDR").unwrap_or_else(|_| "127.0.0.1:3000".to_string());
        let listener = tokio::net::TcpListener::bind(&addr).await?;
        println!("listening on http://{addr}");
        axum::serve(listener, router).await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dep(station: &str, vehicle: &str, time: &str, delay_s: f64) -> Departure {
        Departure {
            station_id: station.into(),
            vehicle_id: vehicle.into(),
            scheduled_time_utc: time.into(),
            delay_s: Some(delay_s),
            canceled: Some(0),
            occupancy: None,
        }
    }

    #[test]
    fn histogram_clips_and_counts() {
        let bins = histogram(&[0.0, 59.0, 60.0, -600.0, 99_999.0]);
        assert_eq!(bins.len(), 35);
        assert_eq!(bins[0], Bin { from_min: -5, count: 1 }); // -10 min is clipped into the first bin
        assert_eq!(bins[5], Bin { from_min: 0, count: 2 }); // 0 s and 59 s
        assert_eq!(bins[6], Bin { from_min: 1, count: 1 }); // 60 s
        assert_eq!(bins[34], Bin { from_min: 29, count: 1 }); // huge delay lands in the last bin
    }

    #[test]
    fn percentile_interpolates() {
        let v = [0.0, 1.0, 2.0, 3.0];
        assert_eq!(percentile(&v, 0.5), 1.5);
        assert_eq!(percentile(&v, 0.0), 0.0);
        assert_eq!(percentile(&v, 1.0), 3.0);
        assert_eq!(percentile(&[], 0.5), 0.0);
    }

    #[test]
    fn stats_separates_median_from_mean() {
        // one long delay pulls the mean up, the median stays at zero
        let s = stats(&[0.0, 0.0, 0.0, 0.0, 10.0]).unwrap();
        assert_eq!(s, Stats { n: 5, mean_min: 2.0, median_min: 0.0, p90_min: 6.0 });
        assert!(stats(&[]).is_none());
    }

    #[test]
    fn grouping_by_hour_keeps_every_delay() {
        let deps = vec![
            dep("a", "v1", "2026-12-17 16:10:00", 60.0),
            dep("a", "v2", "2026-12-17 16:40:00", 180.0),
            dep("a", "v3", "2026-12-17 17:05:00", 0.0),
        ];
        let by_hour = group(deps.iter().filter_map(|d| Some((hour_of(&d.scheduled_time_utc)?, d.delay_s? / 60.0))));
        assert_eq!(by_hour[&16], vec![1.0, 3.0]);
        assert_eq!(stats(&by_hour[&16]).unwrap().mean_min, 2.0);
        assert_eq!(by_hour[&17], vec![0.0]);
    }

    #[test]
    fn rain_points_join_on_station_and_hour() {
        let deps = vec![
            dep("a", "v1", "2026-12-17 16:10:00", 60.0),
            dep("a", "v2", "2026-12-17 16:40:00", 180.0),
            dep("b", "v3", "2026-12-17 16:10:00", 0.0), // no weather row for station b
        ];
        let weather = vec![WeatherHour {
            station_id: "a".into(),
            hour_utc: "2026-12-17 16:00:00".into(),
            temperature_2m: Some(4.0),
            precipitation: Some(1.5),
            wind_speed_10m: Some(20.0),
        }];
        assert_eq!(rain_points(&deps, &weather), vec![RainPoint { precipitation: 1.5, delay_min: 2.0, n: 2 }]);
    }

    #[test]
    fn departures_get_name_type_and_weather() {
        let deps = vec![dep("a", "v1", "2026-12-17 16:10:00", 90.0), dep("b", "v9", "2026-12-17 16:10:00", 0.0)];
        let stations = vec![Station { station_id: "a".into(), name: "Alpha".into(), latitude: Some(50.8), longitude: Some(4.3) }];
        let vehicles = vec![Vehicle { vehicle_id: "v1".into(), vehicle_type: Some("IC".into()) }];
        let weather = vec![WeatherHour {
            station_id: "a".into(),
            hour_utc: "2026-12-17 16:00:00".into(),
            temperature_2m: Some(4.0),
            precipitation: Some(1.5),
            wind_speed_10m: None,
        }];
        let out = join_departures(&deps, &stations, &vehicles, &weather);
        assert_eq!((out[0].station.as_str(), out[0].vehicle_type.as_str(), out[0].delay_min), ("Alpha", "IC", 1.5));
        assert_eq!((out[0].precip, out[0].temp, out[0].wind), (Some(1.5), Some(4.0), None));
        assert_eq!((out[1].station.as_str(), out[1].vehicle_type.as_str(), out[1].precip), ("b", "other", None));
        assert_eq!(out[0].time_utc, "2026-12-17 16:10");
        assert_eq!((out[0].lat, out[0].lon, out[1].lat), (Some(50.8), Some(4.3), None));
    }

    #[test]
    fn hour_is_read_from_the_timestamp() {
        assert_eq!(hour_of("2026-12-17 16:44:00"), Some(16));
        assert_eq!(hour_of("bad"), None);
    }
}
