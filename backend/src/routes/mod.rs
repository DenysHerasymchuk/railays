mod charts;
mod departures;
mod summary;

use axum::{
    http::{header::CACHE_CONTROL, HeaderValue, Method},
    middleware::map_response,
    response::Response,
    routing::get,
    Router,
};
use tower_http::cors::{Any, CorsLayer};

use crate::store::AppState;

async fn health() -> &'static str {
    "ok"
}

async fn cache_successes(mut response: Response) -> Response {
    if response.status().is_success() {
        response.headers_mut().insert(CACHE_CONTROL, HeaderValue::from_static("public, max-age=60"));
    }
    response
}

pub fn router(state: AppState) -> Router {
    let cors = CorsLayer::new().allow_origin(Any).allow_methods([Method::GET]);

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
        .layer(map_response(cache_successes))
        .layer(cors)
}
