
use std::env;

pub struct Config {
    pub bucket: String,
    pub bind_addr: String,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        Ok(Self {
            bucket: env::var("BUCKET").map_err(|_| "set BUCKET to the data lake bucket name".to_string())?,
            bind_addr: env::var("BIND_ADDR").unwrap_or_else(|_| "127.0.0.1:3000".to_string()),
        })
    }
}
