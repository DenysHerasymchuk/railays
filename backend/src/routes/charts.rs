//! Pre-aggregated series, one endpoint per chart. Delays are in minutes; hours and days are UTC.

use std::collections::BTreeMap;

use axum::{extract::State, Json};

use crate::dto::{Bin, DayRow, HeatmapCell, HourRow, RainPoint, TypeRow};
use crate::error::ApiResult;
use crate::join::{rain_points, station_by_id, vehicle_type_by_id, UNKNOWN_VEHICLE_TYPE};
use crate::rows::{Departure, Station, Vehicle, WeatherHour};
use crate::stats::{collect_by_key, histogram, pct, summarize_by_key, summarize_delays, LATE_MINUTES};
use crate::store::{latest_csv, AppState, DEPARTURES, STATIONS, VEHICLES, WEATHER_HOURS};
use crate::time::{day_key, hour_of};

/// GET /api/delay-by-hour: delay statistics and cancellations for each hour of the day.
pub async fn delay_by_hour(State(state): State<AppState>) -> ApiResult<Vec<HourRow>> {
    let departures: Vec<Departure> = latest_csv(&state, DEPARTURES).await?;

    let mut cancellations_by_hour: BTreeMap<u32, u32> = BTreeMap::new();
    for departure in departures.iter().filter(|d| d.is_canceled()) {
        if let Some(hour) = hour_of(&departure.scheduled_time_utc) {
            *cancellations_by_hour.entry(hour).or_default() += 1;
        }
    }

    let delays = departures
        .iter()
        .filter_map(|d| Some((hour_of(&d.scheduled_time_utc)?, d.delay_min()?)));
    let rows = summarize_by_key(delays)
        .into_iter()
        .map(|(hour_utc, stats)| HourRow {
            hour_utc,
            stats,
            cancellations: cancellations_by_hour.get(&hour_utc).copied().unwrap_or(0),
        })
        .collect();
    Ok(Json(rows))
}

/// GET /api/delay-per-day: delay statistics for each calendar day.
pub async fn delay_per_day(State(state): State<AppState>) -> ApiResult<Vec<DayRow>> {
    let departures: Vec<Departure> = latest_csv(&state, DEPARTURES).await?;
    let delays = departures
        .iter()
        .filter_map(|d| Some((day_key(&d.scheduled_time_utc)?.to_string(), d.delay_min()?)));
    let rows = summarize_by_key(delays)
        .into_iter()
        .map(|(day, stats)| DayRow { day, stats })
        .collect();
    Ok(Json(rows))
}

/// GET /api/delay-by-type: delay statistics and the share of late departures for each train type.
pub async fn delay_by_type(State(state): State<AppState>) -> ApiResult<Vec<TypeRow>> {
    let departures: Vec<Departure> = latest_csv(&state, DEPARTURES).await?;
    let vehicles: Vec<Vehicle> = latest_csv(&state, VEHICLES).await?;
    let vehicle_type_by_id = vehicle_type_by_id(&vehicles);

    let delays_by_type = collect_by_key(departures.iter().filter_map(|d| {
        let vehicle_type = vehicle_type_by_id
            .get(d.vehicle_id.as_str())
            .copied()
            .unwrap_or(UNKNOWN_VEHICLE_TYPE);
        Some((vehicle_type.to_string(), d.delay_min()?))
    }));
    let rows = delays_by_type
        .into_iter()
        .filter_map(|(vehicle_type, delays_min)| {
            Some(TypeRow {
                vehicle_type,
                late5_pct: pct(&delays_min, |minutes| minutes >= LATE_MINUTES),
                stats: summarize_delays(&delays_min)?,
            })
        })
        .collect();
    Ok(Json(rows))
}

/// GET /api/rain-vs-delay: mean delay against rainfall, one point per station and hour.
pub async fn rain_vs_delay(State(state): State<AppState>) -> ApiResult<Vec<RainPoint>> {
    let departures: Vec<Departure> = latest_csv(&state, DEPARTURES).await?;
    let weather: Vec<WeatherHour> = latest_csv(&state, WEATHER_HOURS).await?;
    Ok(Json(rain_points(&departures, &weather)))
}

/// GET /api/delay-distribution: departures per whole minute of delay.
pub async fn delay_distribution(State(state): State<AppState>) -> ApiResult<Vec<Bin>> {
    let departures: Vec<Departure> = latest_csv(&state, DEPARTURES).await?;
    let delays_s: Vec<f64> = departures.iter().filter_map(|d| d.delay_s).collect();
    Ok(Json(histogram(&delays_s)))
}

/// GET /api/delay-heatmap: mean delay for each station and hour of the day.
pub async fn delay_heatmap(State(state): State<AppState>) -> ApiResult<Vec<HeatmapCell>> {
    let departures: Vec<Departure> = latest_csv(&state, DEPARTURES).await?;
    let stations: Vec<Station> = latest_csv(&state, STATIONS).await?;
    let station_by_id = station_by_id(&stations);

    let delays = departures.iter().filter_map(|d| {
        let station_name = station_by_id
            .get(d.station_id.as_str())
            .map_or(d.station_id.as_str(), |station| station.name.as_str());
        Some(((station_name.to_string(), hour_of(&d.scheduled_time_utc)?), d.delay_min()?))
    });
    let cells = summarize_by_key(delays)
        .into_iter()
        .map(|((station, hour_utc), stats)| HeatmapCell { station, hour_utc, avg_delay_min: stats.mean_min, n: stats.n })
        .collect();
    Ok(Json(cells))
}
