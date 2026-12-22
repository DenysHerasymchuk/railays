//! One error type for every handler. The client gets a short message; the real cause goes to the log.

use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};

pub enum ApiError {
    NotFound(String),
    Internal,
}

pub type ApiResult<T> = Result<Json<T>, ApiError>;

impl ApiError {
    /// Logs the real error and keeps it from the client, so bucket names and AWS details stay private.
    pub fn internal<E: std::fmt::Display>(e: E) -> Self {
        eprintln!("api error: {e}");
        Self::Internal
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self {
            Self::NotFound(message) => (StatusCode::NOT_FOUND, message).into_response(),
            Self::Internal => (StatusCode::INTERNAL_SERVER_ERROR, "internal error").into_response(),
        }
    }
}
