//! Headline numbers over every departure.

use std::collections::BTreeSet;

use axum::{extract::State, Json};

use crate::dto::Summary;
use crate::error::{ApiError, ApiResult};
use crate::join::delays_min;
use crate::rows::Departure;
use crate::stats::{pct, percentile, round, stats};
use crate::store::{latest_csv, AppState};

pub async fn summary(State(app): State<AppState>) -> ApiResult<Summary> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let mut v = delays_min(&deps);
    let base = stats(&v).ok_or_else(|| ApiError::NotFound("no departures yet".into()))?;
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
