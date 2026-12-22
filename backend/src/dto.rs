//! The JSON the website receives.

use serde::Serialize;

#[derive(Serialize, PartialEq, Debug)]
pub struct Stats {
    pub n: u32,
    pub mean_min: f64,
    pub median_min: f64,
    pub p90_min: f64,
}

#[derive(Serialize)]
pub struct HourRow {
    pub hour_utc: u32,
    #[serde(flatten)]
    pub stats: Stats,
    pub cancellations: u32,
}

#[derive(Serialize)]
pub struct DayRow {
    pub day: String,
    #[serde(flatten)]
    pub stats: Stats,
}

#[derive(Serialize)]
pub struct TypeRow {
    pub vehicle_type: String,
    #[serde(flatten)]
    pub stats: Stats,
    pub late5_pct: f64,
}

#[derive(Serialize, PartialEq, Debug)]
pub struct Bin {
    pub from_min: i32,
    pub count: u32,
}

#[derive(Serialize, PartialEq, Debug)]
pub struct RainPoint {
    pub precipitation: f64,
    pub delay_min: f64,
    pub n: u32,
}

#[derive(Serialize)]
pub struct Cell {
    pub station: String,
    pub hour_utc: u32,
    pub avg_delay_min: f64,
    pub n: u32,
}

/// One departure with its station name, train type and the weather of its hour, for the page to filter and aggregate itself.
#[derive(Serialize)]
pub struct DepartureOut {
    pub station: String,
    pub lat: Option<f64>,
    pub lon: Option<f64>,
    pub vehicle_type: String,
    pub time_utc: String,
    pub delay_min: f64,
    pub canceled: bool,
    pub occupancy: Option<String>,
    pub precip: Option<f64>,
    pub wind: Option<f64>,
    pub temp: Option<f64>,
}

#[derive(Serialize)]
pub struct Summary {
    #[serde(flatten)]
    pub stats: Stats,
    pub p95_min: f64,
    pub max_min: f64,
    pub on_time_pct: f64,
    pub late5_pct: f64,
    pub cancel_pct: f64,
    pub stations: u32,
    pub days: u32,
    pub first_scheduled_utc: String,
    pub last_scheduled_utc: String,
}
