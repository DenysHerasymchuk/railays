//! Headline numbers over every departure.

use std::collections::BTreeSet;

use axum::{extract::State, Json};

use crate::dto::Summary;
use crate::error::{ApiError, ApiResult};
use crate::rows::Departure;
use crate::stats::{pct, percentile, round_to, summarize_delays, LATE_MINUTES, ON_TIME_UNDER_MINUTES, P95};
use crate::store::{latest_csv, AppState, DEPARTURES};
use crate::time::day_key;

/// GET /api/summary: delay statistics, share on time, share late, cancellations, and the period covered.
pub async fn summary(State(state): State<AppState>) -> ApiResult<Summary> {
    let departures: Vec<Departure> = latest_csv(&state, DEPARTURES).await?;

    let mut delays_min_sorted: Vec<f64> = departures.iter().filter_map(Departure::delay_min).collect();
    delays_min_sorted.sort_by(f64::total_cmp);
    let headline_stats = summarize_delays(&delays_min_sorted)
        .ok_or_else(|| ApiError::NotFound("no departures yet".into()))?;

    let scheduled_times: Vec<&str> = departures.iter().map(|d| d.scheduled_time_utc.as_str()).collect();
    let days: BTreeSet<&str> = scheduled_times.iter().filter_map(|time| day_key(time)).collect();
    let canceled = departures.iter().filter(|d| d.is_canceled()).count();
    let stations: BTreeSet<&str> = departures.iter().map(|d| d.station_id.as_str()).collect();

    Ok(Json(Summary {
        stats: headline_stats,
        p95_min: round_to(percentile(&delays_min_sorted, P95), 2),
        max_min: round_to(delays_min_sorted.last().copied().unwrap_or(0.0), 2),
        on_time_pct: pct(&delays_min_sorted, |minutes| minutes < ON_TIME_UNDER_MINUTES),
        late5_pct: pct(&delays_min_sorted, |minutes| minutes >= LATE_MINUTES),
        cancel_pct: round_to(100.0 * canceled as f64 / departures.len() as f64, 1),
        stations: stations.len() as u32,
        days: days.len() as u32,
        first_scheduled_utc: scheduled_times.iter().min().unwrap_or(&"").to_string(),
        last_scheduled_utc: scheduled_times.iter().max().unwrap_or(&"").to_string(),
    }))
}
