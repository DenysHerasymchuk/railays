//! Runs the API as a Lambda behind a Function URL on AWS, or as a local server for development.

use aws_sdk_s3::Client;
use delay_api::{config::Config, routes::router, store::AppState};

#[tokio::main]
async fn main() -> Result<(), lambda_http::Error> {
    let config = Config::from_env()?;
    let aws = aws_config::load_defaults(aws_config::BehaviorVersion::latest()).await;
    let app = router(AppState { s3: Client::new(&aws), bucket: config.bucket });

    // Lambda sets this variable; without it we are on a laptop
    if std::env::var("AWS_LAMBDA_RUNTIME_API").is_ok() {
        lambda_http::run(app).await
    } else {
        let listener = tokio::net::TcpListener::bind(&config.bind_addr).await?;
        println!("listening on http://{}", config.bind_addr);
        axum::serve(listener, app).await?;
        Ok(())
    }
}
