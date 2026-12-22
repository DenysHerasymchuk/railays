//! Pure statistics over delays. No I/O, so every function here is unit tested.

use std::collections::BTreeMap;

use crate::dto::{Bin, Stats};

pub fn round(x: f64, places: i32) -> f64 {
    let k = 10f64.powi(places);
    (x * k).round() / k
}

/// The p-th percentile (0 to 1) of an ascending list, interpolating between neighbours.
pub fn percentile(sorted: &[f64], p: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    let pos = p * (sorted.len() - 1) as f64;
    let (lo, hi) = (pos.floor() as usize, pos.ceil() as usize);
    sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo as f64)
}

/// Count, mean, median and 90th percentile of delays in minutes. None for an empty list.
pub fn stats(values: &[f64]) -> Option<Stats> {
    if values.is_empty() {
        return None;
    }
    let mut v = values.to_vec();
    v.sort_by(f64::total_cmp);
    Some(Stats {
        n: v.len() as u32,
        mean_min: round(v.iter().sum::<f64>() / v.len() as f64, 2),
        median_min: round(percentile(&v, 0.5), 2),
        p90_min: round(percentile(&v, 0.9), 2),
    })
}

/// Collects delays (minutes) per key.
pub fn group<K: Ord>(items: impl Iterator<Item = (K, f64)>) -> BTreeMap<K, Vec<f64>> {
    let mut m: BTreeMap<K, Vec<f64>> = BTreeMap::new();
    for (k, v) in items {
        m.entry(k).or_default().push(v);
    }
    m
}

/// Share of values for which `pred` holds, as a percentage with one decimal.
pub fn pct(values: &[f64], pred: impl Fn(f64) -> bool) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    round(100.0 * values.iter().filter(|v| pred(**v)).count() as f64 / values.len() as f64, 1)
}

/// Counts departures per whole-minute bin. Delays are clipped to -5..30 minutes
/// so a few extreme values do not stretch the axis.
pub fn histogram(delays_s: &[f64]) -> Vec<Bin> {
    let mut counts = vec![0u32; 35];

    for d in delays_s {
        let minute = (d / 60.0).floor().clamp(-5.0, 29.0) as i32;
        counts[(minute + 5) as usize] += 1;
    }

    counts
        .into_iter()
        .enumerate()
        .map(|(i, count)| Bin { from_min: i as i32 - 5, count })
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
        let s = stats(&[0.0, 0.0, 0.0, 0.0, 10.0]).unwrap();
        assert_eq!(s, Stats { n: 5, mean_min: 2.0, median_min: 0.0, p90_min: 6.0 });
        assert!(stats(&[]).is_none());
    }
}
