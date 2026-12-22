import type { Stats } from "../../lib/types.ts";

export const statLines = (s: Stats, lateMin: number): string[] => [
  `${s.n} departures`,
  `median ${s.median_min} min, mean ${s.mean_min} min`,
  `90th percentile ${s.p90_min} min`,
  `${lateMin}+ min late: ${s.late_pct}%`,
];

export const markOpacity = (picked: boolean, anySelected: boolean, thin: boolean): number => (anySelected && !picked ? 0.25 : thin ? 0.4 : 1);
