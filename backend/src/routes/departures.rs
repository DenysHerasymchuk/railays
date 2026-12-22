//! One row per departure, with station, train type and weather attached. The page draws everything from this.

use axum::{extract::State, Json};

use crate::dto::JoinedDeparture;
use crate::error::ApiResult;
use crate::join::join_departures;
use crate::rows::{Departure, Station, Vehicle, WeatherHour};
use crate::store::{latest_csv, AppState, DEPARTURES, STATIONS, VEHICLES, WEATHER_HOURS};

/// GET /api/departures
pub async fn departures(State(state): State<AppState>) -> ApiResult<Vec<JoinedDeparture>> {
    let departures: Vec<Departure> = latest_csv(&state, DEPARTURES).await?;
    let stations: Vec<Station> = latest_csv(&state, STATIONS).await?;
    let vehicles: Vec<Vehicle> = latest_csv(&state, VEHICLES).await?;
    let weather: Vec<WeatherHour> = latest_csv(&state, WEATHER_HOURS).await?;
    Ok(Json(join_departures(&departures, &stations, &vehicles, &weather)))
}
