
pub fn day_key(timestamp: &str) -> Option<&str> {
    timestamp.get(..10)
}

pub fn hour_key(timestamp: &str) -> Option<&str> {
    timestamp.get(..13)
}

pub fn minute_key(timestamp: &str) -> Option<&str> {
    timestamp.get(..16)
}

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
