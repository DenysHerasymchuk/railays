import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { summary } from "../lib/agg.ts";
import { get } from "../lib/api.ts";
import { applyFilters, dayOf, fromQuery, hourOf, isActive, NO_FILTERS, toggleDim, toQuery } from "../lib/filters.ts";
import { uniq } from "../lib/format.ts";
import type { Dep, Dim, Filters, Summary } from "../lib/types.ts";

export type FilterOptions = { days: string[]; stations: string[]; types: string[]; hours: number[] };

type SetFilters = (next: Filters | ((current: Filters) => Filters)) => void;

type Status = "loading" | "error" | "ready";

type DataValue = {
  status: Status;
  error: string | null;
  deps: Dep[];
  filters: Filters;
  setFilters: SetFilters;
  filtered: boolean;
  options: FilterOptions;
  inView: Dep[];
  summaryAll: Summary | null;
  summaryView: Summary | null;
  pick: (dim: Dim, value: string) => void;
  clear: () => void;
};

const DataContext = createContext<DataValue | null>(null);

type Loaded = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; deps: Dep[] };

export function DataProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const { search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    get<Dep[]>("departures").then(
      (deps) => setLoaded({ status: "ready", deps }),
      (e: Error) => setLoaded({ status: "error", error: e.message })
    );
  }, []);

  const filters = useMemo(() => fromQuery(search), [search]);
  const latest = useRef(filters);
  latest.current = filters;
  const setFilters = useCallback<SetFilters>(
    (next) => {
      const value = typeof next === "function" ? next(latest.current) : next;
      latest.current = value;
      navigate({ search: toQuery(value) }, { replace: true });
    },
    [navigate]
  );

  const deps = useMemo(() => (loaded.status === "ready" ? loaded.deps : []), [loaded]);
  const lateMin = filters.lateMin;

  const options = useMemo<FilterOptions>(
    () => ({
      days: uniq(deps.map(dayOf)),
      stations: uniq(deps.map((d) => d.station)),
      types: uniq(deps.map((d) => d.vehicle_type)),
      hours: uniq(deps.map(hourOf)).sort((a, b) => a - b),
    }),
    [deps]
  );

  const inView = useMemo(() => applyFilters(deps, filters), [deps, filters]);
  const summaryAll = useMemo(() => summary(deps, lateMin), [deps, lateMin]);
  const summaryView = useMemo(() => summary(inView, lateMin), [inView, lateMin]);

  const pick = useCallback(
    (dim: Dim, value: string) => setFilters((f) => toggleDim(f, dim, dim === "hour" ? String(parseInt(value, 10)) : value)),
    [setFilters]
  );
  const clear = useCallback(() => setFilters((f) => ({ ...NO_FILTERS, lateMin: f.lateMin })), [setFilters]);

  const value: DataValue = {
    status: loaded.status,
    error: loaded.status === "error" ? loaded.error : null,
    deps,
    filters,
    setFilters,
    filtered: isActive(filters),
    options,
    inView,
    summaryAll,
    summaryView,
    pick,
    clear,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataValue {
  const value = useContext(DataContext);
  if (!value) throw new Error("useData must be used inside DataProvider");
  return value;
}
