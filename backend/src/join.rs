//! Joins between departures, stations, vehicles and weather.

use std::collections::BTreeMap;

use crate::dto::{JoinedDeparture, RainPoint};
use crate::rows::{Departure, Station, Vehicle, WeatherHour};
use crate::stats::{collect_by_key, round_to};
use crate::time::{hour_key, minute_key};

/// The train type shown for a vehicle the vehicle table does not know.
pub const UNKNOWN_VEHICLE_TYPE: &str = "other";

pub fn station_by_id(stations: &[Station]) -> BTreeMap<&str, &Station> {
    stations.iter().map(|station| (station.station_id.as_str(), station)).collect()
}

/// Vehicle id -> train type ("IC", "S1", ...). Vehicles without a type are left out.
pub fn vehicle_type_by_id(vehicles: &[Vehicle]) -> BTreeMap<&str, &str> {
    vehicles
        .iter()
        .filter_map(|vehicle| Some((vehicle.vehicle_id.as_str(), vehicle.vehicle_type.as_deref()?)))
        .collect()
}

/// Mean delay per station and hour, joined with that hour's precipitation.
/// Points without a weather row, or without a measured precipitation value, are dropped.
pub fn rain_points(departures: &[Departure], weather: &[WeatherHour]) -> Vec<RainPoint> {
    let rain_by_station_hour: BTreeMap<(&str, &str), f64> = weather
        .iter()
        .filter_map(|row| Some(((row.station_id.as_str(), hour_key(&row.hour_utc)?), row.precipitation?)))
        .collect();

    let delays_by_station_hour = collect_by_key(departures.iter().filter_map(|departure| {
        let station_hour = (departure.station_id.as_str(), hour_key(&departure.scheduled_time_utc)?);
        rain_by_station_hour
            .contains_key(&station_hour)
            .then_some((station_hour, departure.delay_min()?))
    }));

    delays_by_station_hour
        .into_iter()
        .map(|(station_hour, delays_min)| RainPoint {
            precipitation: rain_by_station_hour[&station_hour],
            delay_min: round_to(delays_min.iter().sum::<f64>() / delays_min.len() as f64, 2),
            n: delays_min.len() as u32,
        })
        .collect()
}

/// Departures with station name, train type and weather attached. Missing parts become "other" or None.
pub fn join_departures(
    departures: &[Departure],
    stations: &[Station],
    vehicles: &[Vehicle],
    weather: &[WeatherHour],
) -> Vec<JoinedDeparture> {
    let station_by_id = station_by_id(stations);
    let vehicle_type_by_id = vehicle_type_by_id(vehicles);
    let weather_by_station_hour: BTreeMap<(&str, &str), &WeatherHour> = weather
        .iter()
        .filter_map(|row| Some(((row.station_id.as_str(), hour_key(&row.hour_utc)?), row)))
        .collect();

    departures
        .iter()
        .filter_map(|departure| {
            let weather = weather_by_station_hour
                .get(&(departure.station_id.as_str(), hour_key(&departure.scheduled_time_utc)?));
            let station = station_by_id.get(departure.station_id.as_str()).copied();
            Some(JoinedDeparture {
                station: station
                    .map_or(departure.station_id.as_str(), |s| s.name.as_str())
                    .to_string(),
                lat: station.and_then(|s| s.latitude),
                lon: station.and_then(|s| s.longitude),
                vehicle_type: vehicle_type_by_id
                    .get(departure.vehicle_id.as_str())
                    .copied()
                    .unwrap_or(UNKNOWN_VEHICLE_TYPE)
                    .to_string(),
                time_utc: minute_key(&departure.scheduled_time_utc)?.to_string(),
                delay_min: round_to(departure.delay_min()?, 2),
                canceled: departure.is_canceled(),
                occupancy: departure.occupancy.clone(),
                precip: weather.and_then(|w| w.precipitation),
                wind: weather.and_then(|w| w.wind_speed_10m),
                temp: weather.and_then(|w| w.temperature_2m),
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::stats::summarize_delays;
    use crate::time::hour_of;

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
        let by_hour = collect_by_key(deps.iter().filter_map(|d| Some((hour_of(&d.scheduled_time_utc)?, d.delay_s? / 60.0))));
        assert_eq!(by_hour[&16], vec![1.0, 3.0]);
        assert_eq!(summarize_delays(&by_hour[&16]).unwrap().mean_min, 2.0);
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
}
