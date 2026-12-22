//! Timestamps in the CSV files look like "2026-12-17 16:44:00" (UTC). These helpers cut them by position.

/// "2026-12-17", used to group by day.
pub fn day_key(timestamp: &str) -> Option<&str> {
    timestamp.get(..10)
}

/// "2026-12-17 16", the key that joins a departure to its weather hour.
pub fn hour_key(timestamp: &str) -> Option<&str> {
    timestamp.get(..13)
}

/// "2026-12-17 16:44", the precision the page shows.
pub fn minute_key(timestamp: &str) -> Option<&str> {
    timestamp.get(..16)
}

/// The hour of day (0 to 23).
pub fn hour_of(timestamp: &str) -> Option<u32> {
    timestamp.get(11..13)?.parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hour_is_read_from_the_timestamp() {
        assert_eq!(hour_of("2026-12-17 16:44:00"), Some(16));
        assert_eq!(hour_of("bad"), None);
    }
}
