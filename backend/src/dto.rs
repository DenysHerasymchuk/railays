//! The JSON the website receives.

use serde::Serialize;

/// How many departures a figure is based on, and their mean, median and 90th percentile delay in minutes.
#[derive(Serialize, PartialEq, Debug)]
pub struct Stats {
    /// Number of departures behind these figures.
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
    /// Share of departures that were 5 minutes late or more (see `stats::LATE_MINUTES`).
    pub late5_pct: f64,
}

#[derive(Serialize, PartialEq, Debug)]
pub struct Bin {
    pub from_min: i32,
    pub count: u32,
}

#[derive(Serialize, PartialEq, Debug)]
pub struct RainPoint {
    /// Millimetres of rain in that hour.
    pub precipitation: f64,
    /// Mean delay of the departures at that station and hour, in minutes.
    pub delay_min: f64,
    pub n: u32,
}

/// Mean delay for one station at one UTC hour.
#[derive(Serialize)]
pub struct HeatmapCell {
    pub station: String,
    pub hour_utc: u32,
    pub avg_delay_min: f64,
    pub n: u32,
}

/// One departure with its station name, train type and the weather of its hour, for the page to filter and aggregate itself.
#[derive(Serialize)]
pub struct JoinedDeparture {
    pub station: String,
    pub lat: Option<f64>,
    pub lon: Option<f64>,
    pub vehicle_type: String,
    pub time_utc: String,
    pub delay_min: f64,
    pub canceled: bool,
    pub occupancy: Option<String>,
    /// Millimetres of rain in the departure's hour.
    pub precip: Option<f64>,
    /// Wind speed in km/h.
    pub wind: Option<f64>,
    /// Degrees Celsius.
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
