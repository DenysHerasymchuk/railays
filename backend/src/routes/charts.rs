//! Pre-aggregated series, one endpoint per chart.

use std::collections::BTreeMap;

use axum::{extract::State, Json};

use crate::dto::{Bin, Cell, DayRow, HourRow, RainPoint, TypeRow};
use crate::error::ApiResult;
use crate::join::{hour_of, rain_points};
use crate::rows::{Departure, Station, Vehicle, WeatherHour};
use crate::stats::{group, histogram, pct, stats};
use crate::store::{latest_csv, AppState};

pub async fn delay_by_hour(State(app): State<AppState>) -> ApiResult<Vec<HourRow>> {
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

pub async fn delay_per_day(State(app): State<AppState>) -> ApiResult<Vec<DayRow>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let rows = group(deps.iter().filter_map(|d| Some((d.scheduled_time_utc.get(..10)?.to_string(), d.delay_s? / 60.0))))
        .into_iter()
        .filter_map(|(day, v)| Some(DayRow { day, stats: stats(&v)? }))
        .collect();
    Ok(Json(rows))
}

pub async fn delay_by_type(State(app): State<AppState>) -> ApiResult<Vec<TypeRow>> {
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

pub async fn rain_vs_delay(State(app): State<AppState>) -> ApiResult<Vec<RainPoint>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let weather: Vec<WeatherHour> = latest_csv(&app, "weather_hour").await?;
    Ok(Json(rain_points(&deps, &weather)))
}

pub async fn delay_distribution(State(app): State<AppState>) -> ApiResult<Vec<Bin>> {
    let rows: Vec<Departure> = latest_csv(&app, "departure").await?;
    let delays: Vec<f64> = rows.iter().filter_map(|r| r.delay_s).collect();
    Ok(Json(histogram(&delays)))
}

pub async fn delay_heatmap(State(app): State<AppState>) -> ApiResult<Vec<Cell>> {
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
