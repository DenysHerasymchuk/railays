
use aws_sdk_s3::Client;
use serde::de::DeserializeOwned;

use crate::error::ApiError;

pub const DEPARTURES: &str = "departure";
pub const STATIONS: &str = "station";
pub const VEHICLES: &str = "vehicle";
pub const WEATHER_HOURS: &str = "weather_hour";

#[derive(Clone)]
pub struct AppState {
    pub s3: Client,
    pub bucket: String,
}

pub async fn latest_csv<T: DeserializeOwned>(state: &AppState, table: &str) -> Result<Vec<T>, ApiError> {
    let mut keys: Vec<String> = Vec::new();
    let mut pages = state
        .s3
        .list_objects_v2()
        .bucket(&state.bucket)
        .prefix(format!("export/{table}/"))
        .into_paginator()
        .send();

    while let Some(page) = pages.next().await {
        let page = page.map_err(ApiError::internal)?;
        keys.extend(
            page.contents()
                .iter()
                .filter_map(|object| object.key())
                .filter(|key| key.ends_with(".csv"))
                .map(String::from),
        );
    }

    keys.sort();
    let key = keys
        .pop()
        .ok_or_else(|| ApiError::NotFound(format!("no export/{table}/ files yet")))?;

    let body = state
        .s3
        .get_object()
        .bucket(&state.bucket)
        .key(&key)
        .send()
        .await
        .map_err(ApiError::internal)?
        .body
        .collect()
        .await
        .map_err(ApiError::internal)?
        .into_bytes();

    csv::Reader::from_reader(body.as_ref())
        .deserialize()
        .collect::<Result<Vec<T>, _>>()
        .map_err(ApiError::internal)
}
