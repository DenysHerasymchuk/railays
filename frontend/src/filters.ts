// Filter state: applying it to departures, toggling values, and keeping it in the URL so a view can be shared.
import type { Dep, Dim, Filters } from "./types.ts";

export const NO_FILTERS: Filters = { days: [], stations: [], types: [], hours: [], weather: "all", lateMin: 5 };

export const dayOf = (d: Dep): string => d.time_utc.slice(0, 10);
export const hourOf = (d: Dep): number => Number(d.time_utc.slice(11, 13));

/** Which filter list belongs to each heatmap and click dimension. */
export const DIM_KEY = { station: "stations", type: "types", hour: "hours" } as const;
export type ListKey = "days" | "stations" | "types" | "hours";

/**
 * Keeps the departures that pass every filter. A chart passes the lists it draws itself in `skip`,
 * so it still shows every bar of its own dimension and dims the unselected ones instead.
 */
export function applyFilters(deps: Dep[], f: Filters, skip: ListKey[] = []): Dep[] {
  const use = (k: ListKey) => !skip.includes(k) && f[k].length > 0;
  return deps.filter(
    (d) =>
      (!use("days") || f.days.includes(dayOf(d))) &&
      (!use("stations") || f.stations.includes(d.station)) &&
      (!use("types") || f.types.includes(d.vehicle_type)) &&
      (!use("hours") || f.hours.includes(hourOf(d))) &&
      (f.weather === "all" || (f.weather === "dry" ? d.precip === 0 : d.precip !== null && d.precip > 0))
  );
}

export const isActive = (f: Filters): boolean =>
  f.days.length + f.stations.length + f.types.length + f.hours.length > 0 || f.weather !== "all";

const toggle = <T,>(xs: T[], x: T): T[] => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

/** Adds the value to a list filter, or removes it when it is already there. */
export function toggleDim(f: Filters, dim: Dim, value: string): Filters {
  if (dim === "hour") return { ...f, hours: toggle(f.hours, Number(value)) };
  const key = DIM_KEY[dim];
  return { ...f, [key]: toggle(f[key], value) };
}

export function toggleList(f: Filters, key: ListKey, value: string | number): Filters {
  return { ...f, [key]: toggle(f[key] as (string | number)[], value) } as Filters;
}

// ---------- URL ----------

/** Writes only the filters that differ from the default, e.g. ?stations=Leuven,Namur&late=3 */
export function toQuery(f: Filters): string {
  const q = new URLSearchParams();
  if (f.days.length) q.set("days", f.days.join(","));
  if (f.stations.length) q.set("stations", f.stations.join(","));
  if (f.types.length) q.set("types", f.types.join(","));
  if (f.hours.length) q.set("hours", f.hours.join(","));
  if (f.weather !== "all") q.set("weather", f.weather);
  if (f.lateMin !== NO_FILTERS.lateMin) q.set("late", String(f.lateMin));
  const s = q.toString();
  return s ? `?${s}` : "";
}

const list = (v: string | null): string[] => (v ? v.split(",").filter(Boolean) : []);

export function fromQuery(search: string): Filters {
  const q = new URLSearchParams(search);
  const weather = q.get("weather");
  const late = Number(q.get("late"));
  return {
    days: list(q.get("days")),
    stations: list(q.get("stations")),
    types: list(q.get("types")),
    hours: list(q.get("hours")).map(Number).filter(Number.isInteger),
    weather: weather === "dry" || weather === "wet" ? weather : "all",
    lateMin: [1, 3, 5].includes(late) ? late : NO_FILTERS.lateMin,
  };
}
