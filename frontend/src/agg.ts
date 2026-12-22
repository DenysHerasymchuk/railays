// Aggregations over departures. These mirror the statistics the Rust API used to compute, so the page can
// recompute them for whatever the filters leave in view.
import { dayOf, hourOf } from "./filters.ts";
import type { DayRow, Dep, DistBin, Dim, HeatCell, HourRow, RainPoint, Stats, StationRow, Summary, TypeRow, XVar } from "./types.ts";

const round = (x: number, places: number): number => {
  const k = 10 ** places;
  return Math.round(x * k) / k;
};

/** The p-th percentile (0 to 1) of an ascending list, interpolating between neighbours. */
export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const pos = p * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

const share = (xs: number[], pred: (x: number) => boolean): number =>
  xs.length ? round((100 * xs.filter(pred).length) / xs.length, 1) : 0;

/** Count, mean, median, 90th percentile and late share of delays in minutes. Null for an empty list. */
export function stats(values: number[], lateMin: number): Stats | null {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  return {
    n: v.length,
    mean_min: round(v.reduce((a, b) => a + b, 0) / v.length, 2),
    median_min: round(percentile(v, 0.5), 2),
    p90_min: round(percentile(v, 0.9), 2),
    late_pct: share(v, (m) => m >= lateMin),
  };
}

function groupBy<K>(deps: Dep[], key: (d: Dep) => K | null): Map<K, Dep[]> {
  const m = new Map<K, Dep[]>();
  for (const d of deps) {
    const k = key(d);
    if (k === null) continue;
    (m.get(k) ?? m.set(k, []).get(k)!).push(d);
  }
  return m;
}

const delays = (deps: Dep[]): number[] => deps.map((d) => d.delay_min);
const byKey = <T extends { n: number }>(rows: T[], order: (r: T) => string | number): T[] =>
  rows.sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0));

export function summary(deps: Dep[], lateMin: number): Summary | null {
  const base = stats(delays(deps), lateMin);
  if (!base) return null;
  const v = delays(deps).sort((a, b) => a - b);
  const times = deps.map((d) => d.time_utc).sort();
  return {
    ...base,
    p95_min: round(percentile(v, 0.95), 2),
    max_min: round(v[v.length - 1], 2),
    on_time_pct: share(v, (m) => m < 1),
    cancel_pct: round((100 * deps.filter((d) => d.canceled).length) / deps.length, 1),
    stations: new Set(deps.map((d) => d.station)).size,
    days: new Set(deps.map(dayOf)).size,
    first_scheduled_utc: times[0],
    last_scheduled_utc: times[times.length - 1],
  };
}

export function hourRows(deps: Dep[], lateMin: number): HourRow[] {
  const rows: HourRow[] = [];
  for (const [hour_utc, g] of groupBy(deps, hourOf)) {
    rows.push({ hour_utc, ...stats(delays(g), lateMin)!, cancellations: g.filter((d) => d.canceled).length });
  }
  return byKey(rows, (r) => r.hour_utc);
}

export function dayRows(deps: Dep[], lateMin: number): DayRow[] {
  const rows: DayRow[] = [];
  for (const [day, g] of groupBy(deps, dayOf)) rows.push({ day, ...stats(delays(g), lateMin)! });
  return byKey(rows, (r) => r.day);
}

export function typeRows(deps: Dep[], lateMin: number): TypeRow[] {
  const rows: TypeRow[] = [];
  for (const [vehicle_type, g] of groupBy(deps, (d) => d.vehicle_type)) {
    rows.push({ vehicle_type, ...stats(delays(g), lateMin)! });
  }
  return byKey(rows, (r) => r.vehicle_type);
}

/** Departures per delay bin of `bin` minutes. Delays are clipped to -5..30 so a few extremes do not stretch the axis. */
export function histogram(deps: Dep[], bin: number): DistBin[] {
  const count = Math.ceil(35 / bin);
  const counts = new Array<number>(count).fill(0);
  for (const d of deps) {
    const clipped = Math.min(Math.max(d.delay_min, -5), 29.999);
    counts[Math.min(Math.floor((clipped + 5) / bin), count - 1)]++;
  }
  return counts.map((c, i) => ({ from_min: -5 + i * bin, count: c }));
}

/** The start of the bin that holds a value, to place a reference line on a binned axis. */
export const binStart = (value: number, bin: number): number => -5 + Math.floor((Math.min(Math.max(value, -5), 29.999) + 5) / bin) * bin;

const DIM_VALUE: Record<Dim, (d: Dep) => string> = {
  station: (d) => d.station,
  type: (d) => d.vehicle_type,
  hour: (d) => `${String(hourOf(d)).padStart(2, "0")}:00`,
};

/** Two dimensions crossed: the mean delay and the departure count of every combination. */
export function crossTab(deps: Dep[], rowDim: Dim, colDim: Dim): HeatCell[] {
  const cells: HeatCell[] = [];
  for (const [key, g] of groupBy(deps, (d) => `${DIM_VALUE[rowDim](d)}\u0000${DIM_VALUE[colDim](d)}`)) {
    const [row, col] = key.split("\u0000");
    cells.push({ row, col, avg_delay_min: round(delays(g).reduce((a, b) => a + b, 0) / g.length, 2), n: g.length });
  }
  return cells;
}

const meanOf = (xs: (number | null)[]): number | null => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? round(v.reduce((a, b) => a + b, 0) / v.length, 1) : null;
};

/** One row per station that has coordinates: delay statistics, mean weather, and its train-type mix. */
export function stationRows(deps: Dep[], lateMin: number): StationRow[] {
  const rows: StationRow[] = [];
  for (const [station, g] of groupBy(deps, (d) => (d.lat === null || d.lon === null ? null : d.station))) {
    const mix = new Map<string, number>();
    for (const d of g) mix.set(d.vehicle_type, (mix.get(d.vehicle_type) ?? 0) + 1);
    rows.push({
      station,
      lat: g[0].lat!,
      lon: g[0].lon!,
      ...stats(delays(g), lateMin)!,
      precip: meanOf(g.map((d) => d.precip)),
      wind: meanOf(g.map((d) => d.wind)),
      temp: meanOf(g.map((d) => d.temp)),
      cancellations: g.filter((d) => d.canceled).length,
      types: [...mix].sort((a, b) => b[1] - a[1]),
    });
  }
  return byKey(rows, (r) => r.station);
}

const X_VALUE: Record<XVar, (d: Dep) => number | null> = {
  precip: (d) => d.precip,
  wind: (d) => d.wind,
  temp: (d) => d.temp,
};

/** Mean delay per station and hour, with that hour's weather value on x. Departures without weather are skipped. */
export function rainPoints(deps: Dep[], x: XVar): RainPoint[] {
  const out: RainPoint[] = [];
  for (const [, g] of groupBy(deps, (d) => (X_VALUE[x](d) === null ? null : `${d.station}|${d.time_utc.slice(0, 13)}`))) {
    out.push({
      x: X_VALUE[x](g[0])!,
      delay_min: round(delays(g).reduce((a, b) => a + b, 0) / g.length, 2),
      n: g.length,
      station: g[0].station,
      hour: hourOf(g[0]),
    });
  }
  return out;
}

// ---------- explore slide ----------

export type ExploreDim = "hour" | "station" | "type" | "day" | "occupancy";
export type Measure = "count" | "median" | "mean" | "p90" | "late" | "cancel";

const EXPLORE_KEY: Record<ExploreDim, (d: Dep) => string> = {
  hour: (d) => String(hourOf(d)).padStart(2, "0"),
  station: (d) => d.station,
  type: (d) => d.vehicle_type,
  day: dayOf,
  occupancy: (d) => d.occupancy ?? "unknown",
};

/** One value per group of the chosen dimension, for the free-form Explore chart. */
export function explore(deps: Dep[], dim: ExploreDim, measure: Measure, lateMin: number): { key: string; value: number; n: number }[] {
  const out: { key: string; value: number; n: number }[] = [];
  for (const [key, g] of groupBy(deps, EXPLORE_KEY[dim])) {
    const s = stats(delays(g), lateMin)!;
    const value = {
      count: s.n,
      median: s.median_min,
      mean: s.mean_min,
      p90: s.p90_min,
      late: s.late_pct,
      cancel: round((100 * g.filter((d) => d.canceled).length) / g.length, 1),
    }[measure];
    out.push({ key, value, n: s.n });
  }
  return byKey(out, (r) => r.key);
}
