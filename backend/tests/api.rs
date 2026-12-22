//! Router checks that need no AWS access: /api/health never touches S3.

use aws_sdk_s3::{config::Region, Client, Config};
use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use delay_api::{routes::router, store::AppState};
use tower::ServiceExt;

fn app() -> axum::Router {
    let s3 = Config::builder().behavior_version(aws_sdk_s3::config::BehaviorVersion::latest()).region(Region::new("us-east-1")).build();
    router(AppState { s3: Client::from_conf(s3), bucket: "unused".into() })
}

async fn get(path: &str) -> axum::response::Response {
    app().oneshot(Request::get(path).body(Body::empty()).unwrap()).await.unwrap()
}

#[tokio::test]
async fn health_is_ok_and_cacheable() {
    let res = get("/api/health").await;
    assert_eq!(res.status(), StatusCode::OK);
    assert_eq!(res.headers()["cache-control"], "public, max-age=60");
}

#[tokio::test]
async fn unknown_path_is_404() {
    assert_eq!(get("/api/nope").await.status(), StatusCode::NOT_FOUND);
}
