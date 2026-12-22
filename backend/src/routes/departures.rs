//! One row per departure, with station, train type and weather attached. The page draws everything from this.

use axum::{extract::State, Json};

use crate::dto::DepartureOut;
use crate::error::ApiResult;
use crate::join::join_departures;
use crate::rows::{Departure, Station, Vehicle, WeatherHour};
use crate::store::{latest_csv, AppState};

pub async fn departures(State(app): State<AppState>) -> ApiResult<Vec<DepartureOut>> {
    let deps: Vec<Departure> = latest_csv(&app, "departure").await?;
    let stations: Vec<Station> = latest_csv(&app, "station").await?;
    let vehicles: Vec<Vehicle> = latest_csv(&app, "vehicle").await?;
    let weather: Vec<WeatherHour> = latest_csv(&app, "weather_hour").await?;
    Ok(Json(join_departures(&deps, &stations, &vehicles, &weather)))
}
