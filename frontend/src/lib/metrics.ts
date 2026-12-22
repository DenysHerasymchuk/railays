import { type Metric, type Stats } from "./types.ts";

export const METRIC_LABEL: Record<Metric, string> = { p90: "90th percentile", median: "median", mean: "mean", late: "late share" };

export function metricValue(r: Stats, m: Metric): number {
  return { p90: r.p90_min, median: r.median_min, mean: r.mean_min, late: r.late_pct }[m];
}

export const METRICS: [Metric, string][] = [["p90", "90th pct"], ["median", "median"], ["mean", "mean"], ["late", "% late"]];

export const metricUnit = (metric: Metric): string => (metric === "late" ? "%" : " min");

export const metricTitle = (metric: Metric, lateMin: number): string =>
  metric === "late" ? `Share ${lateMin}+ min late (%)` : `${metric === "p90" ? "90th pct" : METRIC_LABEL[metric]} delay (min)`;
