//! Rows as they appear in the CSV files that db_export writes.

use serde::Deserialize;

#[derive(Deserialize)]
pub struct Departure {
    pub station_id: String,
    pub vehicle_id: String,
    pub scheduled_time_utc: String,
    /// Delay in seconds; negative means early. Empty when the train has no delay figure.
    pub delay_s: Option<f64>,
    /// 1 = canceled, 0 = ran. The CSV stores a flag; an empty value counts as not canceled.
    pub canceled: Option<u8>,
    pub occupancy: Option<String>,
}

impl Departure {
    /// The delay in minutes, the unit the JSON uses. None when the CSV has no delay figure.
    pub fn delay_min(&self) -> Option<f64> {
        self.delay_s.map(|seconds| seconds / 60.0)
    }

    pub fn is_canceled(&self) -> bool {
        self.canceled == Some(1)
    }
}

#[derive(Deserialize)]
pub struct Station {
    pub station_id: String,
    pub name: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
}

#[derive(Deserialize)]
pub struct Vehicle {
    pub vehicle_id: String,
    pub vehicle_type: Option<String>,
}

#[derive(Deserialize)]
pub struct WeatherHour {
    pub station_id: String,
    pub hour_utc: String,
    /// Degrees Celsius.
    pub temperature_2m: Option<f64>,
    /// Millimetres in that hour.
    pub precipitation: Option<f64>,
    /// Kilometres per hour.
    pub wind_speed_10m: Option<f64>,
}
