//! Joins between departures, stations, vehicles and weather, plus the timestamp keys they use.

use std::collections::BTreeMap;

use crate::dto::{DepartureOut, RainPoint};
use crate::rows::{Departure, Station, Vehicle, WeatherHour};
use crate::stats::{group, round};

/// The hour of day from "YYYY-MM-DD HH:MM:SS".
pub fn hour_of(ts: &str) -> Option<u32> {
    ts.get(11..13)?.parse().ok()
}

/// "YYYY-MM-DD HH" of a timestamp: the key that joins a departure to its weather hour.
pub fn hour_key(ts: &str) -> Option<&str> {
    ts.get(..13)
}

/// Mean delay per station and hour, joined with that hour's precipitation.
/// Points without a weather row, or without a measured precipitation value, are dropped.
pub fn rain_points(deps: &[Departure], weather: &[WeatherHour]) -> Vec<RainPoint> {
    let rain: BTreeMap<(&str, &str), f64> = weather
        .iter()
        .filter_map(|w| Some(((w.station_id.as_str(), hour_key(&w.hour_utc)?), w.precipitation?)))
        .collect();

    let by_cell = group(deps.iter().filter_map(|d| {
        let key = (d.station_id.as_str(), hour_key(&d.scheduled_time_utc)?);
        rain.contains_key(&key).then_some((key, d.delay_s? / 60.0))
    }));

    by_cell
        .into_iter()
        .map(|(key, delays)| RainPoint {
            precipitation: rain[&key],
            delay_min: round(delays.iter().sum::<f64>() / delays.len() as f64, 2),
            n: delays.len() as u32,
        })
        .collect()
}

pub fn delays_min(deps: &[Departure]) -> Vec<f64> {
    deps.iter().filter_map(|d| d.delay_s).map(|s| s / 60.0).collect()
}

/// Departures with station name, train type and weather attached. Missing parts become "other" or None.
pub fn join_departures(
    deps: &[Departure],
    stations: &[Station],
    vehicles: &[Vehicle],
    weather: &[WeatherHour],
) -> Vec<DepartureOut> {
    let names: BTreeMap<&str, &Station> = stations.iter().map(|s| (s.station_id.as_str(), s)).collect();
    let kinds: BTreeMap<&str, &str> = vehicles
        .iter()
        .filter_map(|v| Some((v.vehicle_id.as_str(), v.vehicle_type.as_deref()?)))
        .collect();
    let wx: BTreeMap<(&str, &str), &WeatherHour> = weather
        .iter()
        .filter_map(|w| Some(((w.station_id.as_str(), hour_key(&w.hour_utc)?), w)))
        .collect();

    deps.iter()
        .filter_map(|d| {
            let w = wx.get(&(d.station_id.as_str(), hour_key(&d.scheduled_time_utc)?));
            let st = names.get(d.station_id.as_str()).copied();
            Some(DepartureOut {
                station: st.map_or(d.station_id.as_str(), |s| s.name.as_str()).to_string(),
                lat: st.and_then(|s| s.latitude),
                lon: st.and_then(|s| s.longitude),
                vehicle_type: kinds.get(d.vehicle_id.as_str()).copied().unwrap_or("other").to_string(),
                time_utc: d.scheduled_time_utc.get(..16)?.to_string(),
                delay_min: round(d.delay_s? / 60.0, 2),
                canceled: d.canceled == Some(1),
                occupancy: d.occupancy.clone(),
                precip: w.and_then(|w| w.precipitation),
                wind: w.and_then(|w| w.wind_speed_10m),
                temp: w.and_then(|w| w.temperature_2m),
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::stats::stats;

    fn dep(station: &str, vehicle: &str, time: &str, delay_s: f64) -> Departure {
        Departure {
            station_id: station.into(),
            vehicle_id: vehicle.into(),
            scheduled_time_utc: time.into(),
            delay_s: Some(delay_s),
            canceled: Some(0),
            occupancy: None,
        }
    }

    #[test]
    fn grouping_by_hour_keeps_every_delay() {
        let deps = vec![
            dep("a", "v1", "2026-12-17 16:10:00", 60.0),
            dep("a", "v2", "2026-12-17 16:40:00", 180.0),
            dep("a", "v3", "2026-12-17 17:05:00", 0.0),
        ];
        let by_hour = group(deps.iter().filter_map(|d| Some((hour_of(&d.scheduled_time_utc)?, d.delay_s? / 60.0))));
        assert_eq!(by_hour[&16], vec![1.0, 3.0]);
        assert_eq!(stats(&by_hour[&16]).unwrap().mean_min, 2.0);
        assert_eq!(by_hour[&17], vec![0.0]);
    }

    #[test]
    fn rain_points_join_on_station_and_hour() {
        let deps = vec![
            dep("a", "v1", "2026-12-17 16:10:00", 60.0),
            dep("a", "v2", "2026-12-17 16:40:00", 180.0),
            dep("b", "v3", "2026-12-17 16:10:00", 0.0), // no weather row for station b
        ];
        let weather = vec![WeatherHour {
            station_id: "a".into(),
            hour_utc: "2026-12-17 16:00:00".into(),
            temperature_2m: Some(4.0),
            precipitation: Some(1.5),
            wind_speed_10m: Some(20.0),
        }];
        assert_eq!(rain_points(&deps, &weather), vec![RainPoint { precipitation: 1.5, delay_min: 2.0, n: 2 }]);
    }

    #[test]
    fn departures_get_name_type_and_weather() {
        let deps = vec![dep("a", "v1", "2026-12-17 16:10:00", 90.0), dep("b", "v9", "2026-12-17 16:10:00", 0.0)];
        let stations = vec![Station { station_id: "a".into(), name: "Alpha".into(), latitude: Some(50.8), longitude: Some(4.3) }];
        let vehicles = vec![Vehicle { vehicle_id: "v1".into(), vehicle_type: Some("IC".into()) }];
        let weather = vec![WeatherHour {
            station_id: "a".into(),
            hour_utc: "2026-12-17 16:00:00".into(),
            temperature_2m: Some(4.0),
            precipitation: Some(1.5),
            wind_speed_10m: None,
        }];
        let out = join_departures(&deps, &stations, &vehicles, &weather);
        assert_eq!((out[0].station.as_str(), out[0].vehicle_type.as_str(), out[0].delay_min), ("Alpha", "IC", 1.5));
        assert_eq!((out[0].precip, out[0].temp, out[0].wind), (Some(1.5), Some(4.0), None));
        assert_eq!((out[1].station.as_str(), out[1].vehicle_type.as_str(), out[1].precip), ("b", "other", None));
        assert_eq!(out[0].time_utc, "2026-12-17 16:10");
        assert_eq!((out[0].lat, out[0].lon, out[1].lat), (Some(50.8), Some(4.3), None));
    }

    #[test]
    fn hour_is_read_from_the_timestamp() {
        assert_eq!(hour_of("2026-12-17 16:44:00"), Some(16));
        assert_eq!(hour_of("bad"), None);
    }
}
