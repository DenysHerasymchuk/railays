import { LATE_CHOICES } from "./options.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { binStart, crossTab, explore, histogram, hourRows, percentile, rainPoints, stationRows, stats, typeRows } from "./agg.ts";
import { applyFilters, fromQuery, NO_FILTERS, toggleDim, toQuery } from "./filters.ts";
import { rhoIsClear, spearman, trendLine } from "./stats.ts";
import { dayStory, heatStory, hourStory, mapStory, rainStory, typeStory } from "./story.ts";
import type { Dep, Filters, HourRow, RainPoint, TypeRow } from "./types.ts";

const hour = (hour_utc: number, n: number, p90_min: number): HourRow => ({
  hour_utc, n, p90_min, mean_min: 1, median_min: 0, late_pct: 0, cancellations: 0,
});
const type = (vehicle_type: string, n: number, p90_min: number): TypeRow => ({
  vehicle_type, n, p90_min, mean_min: 1, median_min: 0, late_pct: 5,
});
const pt = (x: number, delay_min: number): RainPoint => ({ x, delay_min, n: 3, station: "A", hour: 16 });

test("hourStory ignores hours with too few departures", () => {
  assert.match(hourStory([hour(16, 3, 30), hour(17, 50, 4)]).headline, /17:00 UTC/);
});

test("hourStory says so when no hour is big enough", () => {
  assert.match(hourStory([hour(16, 3, 30)]).headline, /No hour has enough/);
});

test("typeStory names the type with the longest p90 and uses the late threshold", () => {
  const s = typeStory([type("IC", 200, 2), type("EUR", 13, 20), type("EC", 3, 99)], 3);
  assert.match(s.headline, /^EUR/);
  assert.match(s.body, /5% of them are 3 minutes late/);
});

test("rainStory reports the dry baseline when it has not rained", () => {
  const s = rainStory([pt(0, 2), pt(0, 1)], "precip");
  assert.match(s.headline, /No rain was recorded in the 2 station-hours/);
  assert.match(s.body, /1\.5 min/);
});

test("rainStory reports a rank correlation for wind even without rain", () => {
  assert.match(rainStory([pt(5, 1), pt(10, 2), pt(20, 9), pt(25, 12)], "wind").headline, /wind speed have a rank correlation of 1\.00/);
});

test("heatStory hatches cells with few departures", () => {
  const s = heatStory([
    { row: "A", col: "08:00", avg_delay_min: 9, n: 2 },
    { row: "B", col: "09:00", avg_delay_min: 3, n: 20 },
  ]);
  assert.match(s.headline, /^B, 09:00/);
  assert.match(s.body, /1 of 2/);
});

test("spearman is 1 for a monotone relation and handles ties", () => {
  assert.equal(spearman([pt(0, 1), pt(1, 2), pt(2, 9)]), 1);
  assert.ok(Number.isNaN(spearman([pt(0, 1), pt(0, 2), pt(0, 3)])));
});

test("rhoIsClear needs enough points", () => {
  assert.equal(rhoIsClear(0.5, 5), false);
  assert.equal(rhoIsClear(0.5, 200), true);
});

test("trendLine returns two end points", () => {
  assert.deepEqual(trendLine([pt(0, 1), pt(1, 3), pt(2, 5)])!, [{ x: 0, y: 1 }, { x: 2, y: 5 }]);
});

const dep = (station: string, type: string, time: string, delay: number, precip: number | null = null): Dep => ({
  station, lat: station === "A" ? 50.8 : null, lon: station === "A" ? 4.3 : null, vehicle_type: type, time_utc: time, delay_min: delay, canceled: false, occupancy: null, precip, wind: null, temp: null,
});
const deps = [
  dep("A", "IC", "2026-12-17 16:10", 0, 0),
  dep("A", "IC", "2026-12-17 16:40", 4, 0),
  dep("B", "S", "2026-12-17 17:05", 10, 2),
  dep("B", "IC", "2026-12-18 17:05", 0, 0),
];

test("percentile interpolates and stats separates median from mean", () => {
  assert.equal(percentile([0, 1, 2, 3], 0.5), 1.5);
  assert.deepEqual(stats([0, 0, 0, 0, 10], 5), { n: 5, mean_min: 2, median_min: 0, p90_min: 6, late_pct: 20 });
  assert.equal(stats([], 5), null);
});

test("filters keep a chart's own dimension when skipped", () => {
  const f: Filters = { ...NO_FILTERS, stations: ["A"], hours: [17] };
  assert.equal(applyFilters(deps, f).length, 0);
  assert.equal(applyFilters(deps, f, ["hours"]).length, 2);
  assert.equal(applyFilters(deps, { ...NO_FILTERS, weather: "wet" }).length, 1);
  assert.equal(applyFilters(deps, { ...NO_FILTERS, weather: "dry" }).length, 3);
});

test("toggleDim adds then removes, and the URL round-trips", () => {
  const on = toggleDim(NO_FILTERS, "station", "Leuven");
  assert.deepEqual(on.stations, ["Leuven"]);
  assert.deepEqual(toggleDim(on, "station", "Leuven").stations, []);
  const f: Filters = { ...NO_FILTERS, stations: ["A", "B"], hours: [16], weather: "dry", lateMin: 10 };
  assert.deepEqual(fromQuery(toQuery(f)), f);
  for (const lateMin of LATE_CHOICES) assert.equal(fromQuery(toQuery({ ...NO_FILTERS, lateMin })).lateMin, lateMin);
  assert.equal(toQuery(NO_FILTERS), "");
});

test("aggregations group by hour, type and cross two dimensions", () => {
  assert.deepEqual(hourRows(deps, 5).map((r) => [r.hour_utc, r.n]), [[16, 2], [17, 2]]);
  assert.deepEqual(typeRows(deps, 5).map((r) => [r.vehicle_type, r.n]), [["IC", 3], ["S", 1]]);
  const cell = crossTab(deps, "station", "hour").find((c) => c.row === "A" && c.col === "16:00")!;
  assert.deepEqual([cell.avg_delay_min, cell.n], [2, 2]);
});

test("histogram bins clip and binStart finds the bin", () => {
  const h = histogram([dep("A", "IC", "2026-12-17 16:10", 0), dep("A", "IC", "2026-12-17 16:11", 99)], 5);
  assert.equal(h.length, 6);
  assert.equal(h[0].count, 1);
  assert.equal(h[5].count, 1);
  assert.equal(binStart(2.4, 5), 0);
  assert.equal(binStart(-3, 5), 0);
});

test("stationRows keep stations with coordinates and mix the train types", () => {
  const rows = stationRows(deps, 5);
  assert.deepEqual(rows.map((r) => [r.station, r.n, r.precip]), [["A", 2, 0]]);
  assert.deepEqual(rows[0].types, [["IC", 2]]);
  assert.match(mapStory(rows).headline, /No station has enough/);
});

test("rainPoints skip departures without weather, explore groups by dimension", () => {
  const pts = rainPoints(deps, "precip");
  assert.equal(pts.length, 3);
  assert.deepEqual(explore(deps, "type", "count", 5).map((r) => [r.key, r.value]), [["IC", 3], ["S", 1]]);
  assert.equal(explore(deps, "day", "late", 5).find((r) => r.key === "2026-12-17")!.value, 33.3);
});

test("dayStory reports the mean when the median is flat", () => {
  const row = (day: string, mean_min: number) => ({ day, n: 10, mean_min, median_min: 0, p90_min: 1, late_pct: 0 });
  const story = dayStory([row("2026-12-17", 0.9), row("2026-12-18", 0.4)]);
  assert.match(story.headline, /stayed at 0 min/);
  assert.match(story.headline, /mean went from 0\.9 min to 0\.4 min/);
});
