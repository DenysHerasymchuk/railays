//! Pure statistics over delays. No I/O, so every function here is unit tested.

use std::collections::BTreeMap;

use crate::dto::{Bin, Stats};

/// A departure counts as late from this many minutes on.
pub const LATE_MINUTES: f64 = 5.0;
/// A departure counts as on time when it is less than this many minutes late.
pub const ON_TIME_UNDER_MINUTES: f64 = 1.0;

pub const MEDIAN: f64 = 0.5;
const P90: f64 = 0.9;
pub const P95: f64 = 0.95;

/// The histogram has one bin per whole minute from -5 to 29. The first bin also holds anything earlier
/// and the last anything later, so a few extreme values do not stretch the axis.
const HISTOGRAM_FIRST_MINUTE: i32 = -5;
const HISTOGRAM_LAST_MINUTE: i32 = 29;
const HISTOGRAM_BINS: usize = (HISTOGRAM_LAST_MINUTE - HISTOGRAM_FIRST_MINUTE + 1) as usize;

/// Rounds to the given number of decimal places: `round_to(1.236, 2)` is `1.24`.
pub fn round_to(value: f64, decimals: i32) -> f64 {
    let scale = 10f64.powi(decimals);
    (value * scale).round() / scale
}

/// The p-th percentile (0 to 1) of an ascending list, interpolating between neighbours.
pub fn percentile(sorted: &[f64], p: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    let position = p * (sorted.len() - 1) as f64;
    let (below, above) = (position.floor() as usize, position.ceil() as usize);
    sorted[below] + (sorted[above] - sorted[below]) * (position - below as f64)
}

/// Count, mean, median and 90th percentile of delays in minutes. None for an empty list.
pub fn summarize_delays(delays_min: &[f64]) -> Option<Stats> {
    if delays_min.is_empty() {
        return None;
    }
    let mut sorted = delays_min.to_vec();
    sorted.sort_by(f64::total_cmp);
    Some(Stats {
        n: sorted.len() as u32,
        mean_min: round_to(sorted.iter().sum::<f64>() / sorted.len() as f64, 2),
        median_min: round_to(percentile(&sorted, MEDIAN), 2),
        p90_min: round_to(percentile(&sorted, P90), 2),
    })
}

/// Groups (key, value) pairs into key -> all its values. Callers pass delays in minutes.
pub fn collect_by_key<K: Ord>(pairs: impl Iterator<Item = (K, f64)>) -> BTreeMap<K, Vec<f64>> {
    let mut by_key: BTreeMap<K, Vec<f64>> = BTreeMap::new();
    for (key, value) in pairs {
        by_key.entry(key).or_default().push(value);
    }
    by_key
}

/// `collect_by_key` followed by `summarize_delays` for each group. Keys come back in order.
pub fn summarize_by_key<K: Ord>(pairs: impl Iterator<Item = (K, f64)>) -> Vec<(K, Stats)> {
    collect_by_key(pairs)
        .into_iter()
        .filter_map(|(key, delays_min)| Some((key, summarize_delays(&delays_min)?)))
        .collect()
}

/// Share of values for which `condition` holds, as a percentage with one decimal.
pub fn pct(values: &[f64], condition: impl Fn(f64) -> bool) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let matching = values.iter().filter(|value| condition(**value)).count();
    round_to(100.0 * matching as f64 / values.len() as f64, 1)
}

/// Counts departures per whole-minute bin from delays in seconds. The first bin means "-5 minutes or earlier"
/// and the last "29 minutes or later".
pub fn histogram(delays_s: &[f64]) -> Vec<Bin> {
    let mut counts = vec![0u32; HISTOGRAM_BINS];

    for &delay_s in delays_s {
        let minute = (delay_s / 60.0)
            .floor()
            .clamp(HISTOGRAM_FIRST_MINUTE as f64, HISTOGRAM_LAST_MINUTE as f64) as i32;
        counts[(minute - HISTOGRAM_FIRST_MINUTE) as usize] += 1;
    }

    counts
        .into_iter()
        .enumerate()
        .map(|(i, count)| Bin { from_min: HISTOGRAM_FIRST_MINUTE + i as i32, count })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn histogram_clips_and_counts() {
        let bins = histogram(&[0.0, 59.0, 60.0, -600.0, 99_999.0]);
        assert_eq!(bins.len(), 35);
        assert_eq!(bins[0], Bin { from_min: -5, count: 1 }); // -10 min is clipped into the first bin
        assert_eq!(bins[5], Bin { from_min: 0, count: 2 }); // 0 s and 59 s
        assert_eq!(bins[6], Bin { from_min: 1, count: 1 }); // 60 s
        assert_eq!(bins[34], Bin { from_min: 29, count: 1 }); // huge delay lands in the last bin
    }

    #[test]
    fn percentile_interpolates() {
        let v = [0.0, 1.0, 2.0, 3.0];
        assert_eq!(percentile(&v, 0.5), 1.5);
        assert_eq!(percentile(&v, 0.0), 0.0);
        assert_eq!(percentile(&v, 1.0), 3.0);
        assert_eq!(percentile(&[], 0.5), 0.0);
    }

    #[test]
    fn stats_separates_median_from_mean() {
        // one long delay pulls the mean up, the median stays at zero
        let s = summarize_delays(&[0.0, 0.0, 0.0, 0.0, 10.0]).unwrap();
        assert_eq!(s, Stats { n: 5, mean_min: 2.0, median_min: 0.0, p90_min: 6.0 });
        assert!(summarize_delays(&[]).is_none());
    }
}
