//! URL paths and the layers every response passes through.

mod charts;
mod departures;
mod summary;

use axum::{
    http::{header::CACHE_CONTROL, HeaderValue, Method},
    routing::get,
    Router,
};
use tower_http::{
    cors::{Any, CorsLayer},
    set_header::SetResponseHeaderLayer,
};

use crate::store::AppState;

async fn health() -> &'static str {
    "ok"
}

pub fn router(state: AppState) -> Router {
    // shortcut: any origin may read, because the data is public and read-only; limit it to the site's origin if it ever holds personal data
    let cors = CorsLayer::new().allow_origin(Any).allow_methods([Method::GET]);
    // The export changes once a day, so a minute of caching is safe and spares S3.
    let cache = SetResponseHeaderLayer::overriding(CACHE_CONTROL, HeaderValue::from_static("public, max-age=60"));

    Router::new()
        .route("/api/health", get(health))
        .route("/api/departures", get(departures::departures))
        .route("/api/summary", get(summary::summary))
        .route("/api/delay-by-hour", get(charts::delay_by_hour))
        .route("/api/delay-per-day", get(charts::delay_per_day))
        .route("/api/delay-by-type", get(charts::delay_by_type))
        .route("/api/rain-vs-delay", get(charts::rain_vs_delay))
        .route("/api/delay-distribution", get(charts::delay_distribution))
        .route("/api/delay-heatmap", get(charts::delay_heatmap))
        .with_state(state)
        .layer(cache)
        .layer(cors)
}
