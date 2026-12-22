import type { ExploreDim, Measure } from "./agg.ts";
import type { Dim } from "./types.ts";

export const LATE_CHOICES = [2, 5, 10, 15];
export const HEAT_DIMS: [Dim, string][] = [["station", "station"], ["type", "train type"], ["hour", "hour"]];
export const EXPLORE_DIMS: [ExploreDim, string][] = [["hour", "hour"], ["station", "station"], ["type", "train type"], ["day", "day"], ["occupancy", "occupancy"]];
export const MEASURES: [Measure, string][] = [["count", "departures"], ["median", "median delay"], ["mean", "mean delay"], ["p90", "90th percentile"], ["late", "late share"], ["cancel", "cancelled share"]];
