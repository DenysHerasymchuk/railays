//! The only code that talks to S3: reads the newest CSV that db_export wrote for a table.

use aws_sdk_s3::Client;
use serde::de::DeserializeOwned;

use crate::error::ApiError;

#[derive(Clone)]
pub struct AppState {
    pub s3: Client,
    pub bucket: String,
}

/// Reads the newest export/<name>/.../<name>.csv from the bucket and parses every row as T.
/// db_export writes the whole table on each run, so the newest file holds all the data.
pub async fn latest_csv<T: DeserializeOwned>(app: &AppState, name: &str) -> Result<Vec<T>, ApiError> {
    let mut keys: Vec<String> = Vec::new();
    let mut pages = app
        .s3
        .list_objects_v2()
        .bucket(&app.bucket)
        .prefix(format!("export/{name}/"))
        .into_paginator()
        .send();

    while let Some(page) = pages.next().await {
        let page = page.map_err(ApiError::internal)?;
        keys.extend(
            page.contents()
                .iter()
                .filter_map(|o| o.key())
                .filter(|k| k.ends_with(".csv"))
                .map(String::from),
        );
    }

    keys.sort();
    let key = keys
        .pop()
        .ok_or_else(|| ApiError::NotFound(format!("no export/{name}/ files yet")))?;

    let body = app
        .s3
        .get_object()
        .bucket(&app.bucket)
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
