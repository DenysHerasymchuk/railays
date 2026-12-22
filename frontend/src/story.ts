// Turns the API data into the sentences on each slide.
// The wording is computed from the data, so a slide never claims something the numbers do not show.
import { rhoIsClear, spearman } from "./stats.ts";
import type { DayRow, HeatCell, HourRow, RainPoint, StationRow, Story, Summary, TypeRow, XVar } from "./types.ts";

/** Groups with fewer departures than this are too small to rank. */
export const MIN_N = 10;
/** Heatmap cells with fewer departures than this are hatched. */
export const MIN_CELL_N = 5;

const min = (x: number): string => `${x} min`;
const round1 = (x: number): number => Math.round(x * 10) / 10;
/** Mean delay of the points, each weighted by the departures behind it. */
const weighted = (ps: RainPoint[]): number => {
  const n = ps.reduce((a, p) => a + p.n, 0);
  return n ? ps.reduce((a, p) => a + p.delay_min * p.n, 0) / n : 0;
};

/** The delay distribution slide: most trains are on time, a few are very late. */
export function distStory(s: Summary): Story {
  return {
    headline: `${s.on_time_pct}% of departures leave within a minute. The worst was ${min(s.max_min)} late.`,
    body: `Median ${min(s.median_min)}, mean ${min(s.mean_min)}, 90% within ${min(s.p90_min)}, 95% within ${min(s.p95_min)}, from ${s.n} departures. The mean is above the median because a few long delays pull it up, so the median describes a typical train better.`,
  };
}

/** The hour slide: ranks hours by the 90th percentile, ignoring hours with too few departures. */
export function hourStory(rows: HourRow[]): Story {
  const big = rows.filter((r) => r.n >= MIN_N);
  if (big.length === 0) {
    const most = Math.max(...rows.map((r) => r.n));
    return {
      headline: "No hour has enough departures to rank yet.",
      body: `The fullest hour holds ${most} departures and the cut-off is ${MIN_N}.`,
    };
  }
  const worst = big.reduce((a, b) => (b.p90_min > a.p90_min ? b : a));
  return {
    headline: `Around ${worst.hour_utc}:00 UTC, 1 departure in 10 is ${min(worst.p90_min)} late or more.`,
    body: `That hour has ${worst.n} departures, a median of ${min(worst.median_min)} and ${worst.cancellations} cancellations. Hours with fewer than ${MIN_N} departures are faded.`,
  };
}

/** The service-type slide: which type has the longest 90th percentile among types with enough departures. */
export function typeStory(rows: TypeRow[], lateMin: number): Story {
  const big = rows.filter((r) => r.n >= MIN_N);
  if (big.length === 0) return { headline: "No service type has enough departures yet.", body: "" };
  const worst = big.reduce((a, b) => (b.p90_min > a.p90_min ? b : a));
  const biggest = big.reduce((a, b) => (b.n > a.n ? b : a));
  return {
    headline: `${worst.vehicle_type} trains run latest: 1 in 10 is ${min(worst.p90_min)} late or more.`,
    body: `${worst.vehicle_type} has ${worst.n} departures and ${worst.late_pct}% of them are ${lateMin} minutes late or more. ${biggest.vehicle_type} is the biggest group at ${biggest.n} departures, with a median of ${min(biggest.median_min)}.`,
  };
}

/** The weather slide: dry baseline while it has not rained, otherwise a rank correlation of the chosen x value. */
export function rainStory(points: RainPoint[], x: XVar): Story {
  const dryMean = round1(weighted(points.filter((p) => p.x === 0)));
  if (x === "precip" && !points.some((p) => p.x > 0)) {
    return {
      headline: `No rain was recorded in the ${points.length} station-hours in view.`,
      body: `The dry baseline is ${min(dryMean)} average delay. The collector keeps polling every 15 minutes, so the comparison appears once a rainy hour has been recorded.`,
    };
  }
  const rho = spearman(points);
  const name = { precip: "rain", wind: "wind speed", temp: "temperature" }[x];
  const verdict = rhoIsClear(rho, points.length)
    ? "That is distinguishable from zero."
    : "That is too few points to tell it from zero.";
  return {
    headline: `Delay and ${name} have a rank correlation of ${Number.isFinite(rho) ? rho.toFixed(2) : "undefined"} over ${points.length} station-hours.`,
    body: `${verdict} Station-hours are weighted equally here. Rush hour and weather can overlap, so a correlation does not show cause.`,
  };
}

/** The map slide: slowest and calmest station among those with enough departures, then the weather across them. */
export function mapStory(rows: StationRow[]): Story {
  const big = rows.filter((r) => r.n >= MIN_N);
  const range = (f: (r: StationRow) => number | null, unit: string): string => {
    const v = rows.map(f).filter((x): x is number => x !== null);
    return v.length ? `${Math.min(...v)} to ${Math.max(...v)} ${unit}` : "not recorded";
  };
  const wet = rows.filter((r) => (r.precip ?? 0) > 0).length;
  const weather = wet
    ? `Rain fell at ${wet} of ${rows.length} stations.`
    : `No station recorded rain. Wind ranged ${range((r) => r.wind, "km/h")} and temperature ${range((r) => r.temp, "°C")}.`;
  if (big.length === 0) return { headline: "No station has enough departures to rank yet.", body: weather };
  const worst = big.reduce((a, b) => (b.mean_min > a.mean_min ? b : a));
  const best = big.reduce((a, b) => (b.mean_min < a.mean_min ? b : a));
  return {
    headline: `${worst.station} is the slowest station: ${min(worst.mean_min)} average delay over ${worst.n} departures.`,
    body: `${best.station} is the calmest at ${min(best.mean_min)}. ${weather}`,
  };
}

/** The per-day slide: one day gives a baseline, two or more give a direction. */
export function dayStory(days: DayRow[]): Story {
  if (days.length === 1) {
    const d = days[0];
    return {
      headline: `One day so far: median ${min(d.median_min)}, mean ${min(d.mean_min)}, from ${d.n} departures.`,
      body: `A trend needs two days. The shaded band on the chart will run from the median to the 90th percentile of each day, which is ${min(d.p90_min)} today.`,
    };
  }
  const first = days[0];
  const last = days[days.length - 1];
  const diff = round1(last.median_min - first.median_min);
  return {
    headline: `The daily median went from ${min(first.median_min)} to ${min(last.median_min)}, a change of ${diff > 0 ? "+" : ""}${diff} min.`,
    body: `${days.length} days from ${first.day} to ${last.day}, ${days.reduce((a, d) => a + d.n, 0)} departures in total. The shaded band is median to 90th percentile.`,
  };
}

/** The heatmap slide: slowest cell among those with enough departures. */
export function heatStory(cells: HeatCell[]): Story {
  const big = cells.filter((c) => c.n >= MIN_CELL_N);
  const small = cells.length - big.length;
  if (big.length === 0) {
    return { headline: "No combination has enough departures yet.", body: `A cell needs ${MIN_CELL_N} departures to be ranked.` };
  }
  const worst = big.reduce((a, b) => (b.avg_delay_min > a.avg_delay_min ? b : a));
  return {
    headline: `${worst.row}, ${worst.col}: ${min(worst.avg_delay_min)} average delay over ${worst.n} departures.`,
    body: `${small} of ${cells.length} cells have fewer than ${MIN_CELL_N} departures and are hatched. A mean over so few departures moves with every single train.`,
  };
}
