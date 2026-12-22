import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { crossTab, dayRows, explore, histogram, hourRows, rainPoints, stationRows, summary, typeRows, type ExploreDim, type Measure } from "./agg.ts";
import { get } from "./api.ts";
import { DayChart, Distribution, ExploreChart, Heatmap, HourBars, METRIC_LABEL, RainScatter, TypeBars, type DayShow } from "./charts.tsx";
import { applyFilters, DIM_KEY, dayOf, fromQuery, hourOf, isActive, NO_FILTERS, toggleDim, toQuery } from "./filters.ts";
import { BelgiumMap } from "./map.tsx";
import { dayStory, distStory, heatStory, hourStory, mapStory, MIN_CELL_N, MIN_N, rainStory, typeStory } from "./story.ts";
import type { Dep, Dim, Filters, Metric, Part, Story, Summary, XVar } from "./types.ts";
import { Check, Controls, DataTable, FilterBar, Select, Seg } from "./ui.tsx";

const TOTAL = 10;
const STATIONS_SLIDE = 7;

// A slide is `group` with data-active; anything with REVEAL settles in while its slide is the active one.
const REVEAL =
  "translate-y-4 opacity-0 transition duration-700 ease-out group-data-[active=true]:translate-y-0 group-data-[active=true]:opacity-100 motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none";
const KICKER = "text-sm font-bold uppercase tracking-[0.16em] text-tan";
const TITLE = "max-w-4xl text-balance text-3xl font-bold leading-[1.08] tracking-tight md:text-5xl";
const SLIDE = "group relative flex min-h-dvh snap-start px-6 pb-12 pt-28 md:px-24";

const delay = (i: number) => ({ transitionDelay: `${i * 120}ms` });
const pad = (h: number): string => `${String(h).padStart(2, "0")}:00`;
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const uniq = <T,>(xs: T[]): T[] => [...new Set(xs)].sort() as T[];

/** Loads the departures once. One failure shows on every chart instead of blanking the deck. */
function useDepartures(): Part<Dep[]> | null {
  const [state, setState] = useState<Part<Dep[]> | null>(null);
  useEffect(() => {
    get<Dep[]>("departures").then(
      (data) => setState({ data }),
      (e: Error) => setState({ error: e.message })
    );
  }, []);
  return state;
}

type SlideProps = {
  kicker: string;
  story: Story;
  caption: string;
  count: string;
  table?: { head: string[]; rows: (string | number)[][]; file: string };
  controls?: ReactNode;
  tall?: boolean;
  children: ReactNode;
};

/** One full-screen slide: the story on the left, the controls and chart on the right. */
function Slide({ kicker, story, caption, count, table, controls, tall, children }: SlideProps) {
  return (
    <section data-slide className={`${SLIDE} grid grid-cols-1 items-center gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14`}>
      <div className="flex flex-col gap-5">
        <p className={`${KICKER} ${REVEAL}`}>{kicker}</p>
        <h2 className={`${TITLE} ${REVEAL}`} style={delay(1)}>{story.headline}</h2>
        <p className={`max-w-prose text-base font-medium text-cream/85 md:text-lg ${REVEAL}`} style={delay(2)}>{story.body}</p>
      </div>
      <figure className={`min-w-0 ${REVEAL}`} style={delay(2)}>
        {controls && <Controls>{controls}</Controls>}
        <div className={tall ? "h-[56dvh] min-h-80" : "h-[46dvh] min-h-64"}>{children}</div>
        <figcaption className="mt-2 text-sm font-medium text-cream/75">{caption} {count}</figcaption>
        {table && <DataTable {...table} />}
      </figure>
    </section>
  );
}

const NONE: Story = { headline: "No departures match the filters.", body: "Remove a filter or press Clear all." };
const LOADING: Story = { headline: "Loading the data...", body: "" };

function Stat({ value, label, all }: { value: number | string; label: string; all?: string }) {
  return (
    <div>
      <div className="text-4xl font-bold tracking-tight text-tan md:text-5xl">{value}</div>
      <div className="mt-1 text-sm font-medium text-cream/85">{label}</div>
      {all && <div className="text-xs font-medium text-cream/60">all: {all}</div>}
    </div>
  );
}

function Title({ s, all, filtered, lateMin }: { s: Summary | null; all: Summary | null; filtered: boolean; lateMin: number }) {
  const v = (x: number | undefined, suffix = "") => (x === undefined ? "..." : `${x}${suffix}`);
  const cmp = (pick: (x: Summary) => number, suffix = "") => (filtered && all ? `${pick(all)}${suffix}` : undefined);
  return (
    <section data-slide className={`${SLIDE} flex-col justify-center gap-8`}>
      <p className={`${KICKER} ${REVEAL}`}>Belgian rail and weather</p>
      <h1 className={`max-w-5xl text-balance text-5xl font-bold leading-[1.02] tracking-tight md:text-8xl ${REVEAL}`} style={delay(1)}>
        How late is the Belgian railway, and does the weather care?
      </h1>
      <div className={`flex flex-wrap gap-x-12 gap-y-5 ${REVEAL}`} style={delay(2)}>
        <Stat value={v(s?.n)} label="departures" all={cmp((x) => x.n)} />
        <Stat value={v(s?.median_min, " min")} label="median delay" all={cmp((x) => x.median_min, " min")} />
        <Stat value={v(s?.p90_min, " min")} label="90th percentile" all={cmp((x) => x.p90_min, " min")} />
        <Stat value={v(s?.late_pct, "%")} label={`${lateMin}+ min late`} all={cmp((x) => x.late_pct, "%")} />
        <Stat value={v(s?.stations)} label="stations" all={cmp((x) => x.stations)} />
        <Stat value={v(s?.days)} label={s?.days === 1 ? "day" : "days"} all={cmp((x) => x.days)} />
      </div>
    </section>
  );
}

function Pipeline({ s }: { s: Summary | null }) {
  const steps: [string, string][] = [
    ["iRail, Open-Meteo, De Lijn", "3 APIs, 2 open and 1 with a key"],
    ["Lambda and EventBridge", "every 15 minutes, De Lijn daily"],
    ["S3 raw/", "answers stored unchanged"],
    ["Lambda clean_data", "types, UTC, duplicates, rejected rows"],
    ["Athena and MySQL", s ? `${s.n} departures, ${s.stations} stations` : "joined with weather"],
    ["Rust API", "one row per departure, weather attached"],
    ["This page", "filters and aggregates in the browser"],
  ];
  return (
    <section data-slide className={`${SLIDE} flex-col justify-center gap-7`}>
      <p className={`${KICKER} ${REVEAL}`}>Pipeline</p>
      <h2 className={`${TITLE} ${REVEAL}`} style={delay(1)}>Seven steps lie between the raw API answers and these charts.</h2>
      <ol className={`grid gap-3 md:grid-cols-7 ${REVEAL}`} style={delay(2)}>
        {steps.map(([name, note], i) => (
          <li key={name} className="rounded-xl border border-white/15 bg-black/15 p-4">
            <span className="text-sm font-bold text-tan">{i + 1}</span>
            <div className="mt-1 font-bold leading-snug">{name}</div>
            <div className="mt-1 text-sm font-medium text-cream/75">{note}</div>
          </li>
        ))}
      </ol>
      <p className={`max-w-prose text-base font-medium text-cream/85 md:text-lg ${REVEAL}`} style={delay(3)}>
        AWS Step Functions runs clean_data, the Athena join, the MySQL load and the CSV export at 02:30 UTC. For each
        station, vehicle and scheduled time, clean_data keeps the newest copy.
      </p>
    </section>
  );
}

const HEAT_DIMS: [Dim, string][] = [["station", "station"], ["type", "train type"], ["hour", "hour"]];
const EXPLORE_DIMS: [ExploreDim, string][] = [["hour", "hour"], ["station", "station"], ["type", "train type"], ["day", "day"], ["occupancy", "occupancy"]];
const MEASURES: [Measure, string][] = [["count", "departures"], ["median", "median delay"], ["mean", "mean delay"], ["p90", "90th percentile"], ["late", "late share"], ["cancel", "cancelled share"]];
const METRICS: [Metric, string][] = [["p90", "90th pct"], ["median", "median"], ["mean", "mean"], ["late", "% late"]];

export default function App() {
  const part = useDepartures();
  const deck = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [filters, setFilters] = useState<Filters>(() => fromQuery(window.location.search));

  // per-chart settings
  const [bin, setBin] = useState(1);
  const [log, setLog] = useState(false);
  const [hourMetric, setHourMetric] = useState<Metric>("p90");
  const [typeMetric, setTypeMetric] = useState<Metric>("p90");
  const [xvar, setXvar] = useState<XVar>("precip");
  const [mapMetric, setMapMetric] = useState<Metric>("mean");
  const [dayShow, setDayShow] = useState<DayShow>({ median: true, mean: true, band: true });
  const [rowDim, setRowDim] = useState<Dim>("station");
  const [colDim, setColDim] = useState<Dim>("hour");
  const [exDim, setExDim] = useState<ExploreDim>("station");
  const [exMeasure, setExMeasure] = useState<Measure>("median");
  const [exKind, setExKind] = useState<"bar" | "line">("bar");

  // the filters live in the URL, so a view can be copied and re-opened
  useEffect(() => {
    window.history.replaceState(null, "", `${window.location.pathname}${toQuery(filters)}`);
  }, [filters]);

  const deps = useMemo(() => (part && part.error === undefined ? part.data : []), [part]);
  const lateMin = filters.lateMin;
  const filtered = isActive(filters);

  const options = useMemo(
    () => ({
      days: uniq(deps.map(dayOf)),
      stations: uniq(deps.map((d) => d.station)),
      types: uniq(deps.map((d) => d.vehicle_type)),
      hours: uniq(deps.map(hourOf)).sort((a, b) => a - b),
    }),
    [deps]
  );

  const inView = useMemo(() => applyFilters(deps, filters), [deps, filters]);
  const sAll = useMemo(() => summary(deps, lateMin), [deps, lateMin]);
  const sView = useMemo(() => summary(inView, lateMin), [inView, lateMin]);

  // each chart draws every value of its own dimension and dims the unselected ones
  const hoursData = useMemo(() => applyFilters(deps, filters, ["hours"]), [deps, filters]);
  const typesData = useMemo(() => applyFilters(deps, filters, ["types"]), [deps, filters]);
  const daysData = useMemo(() => applyFilters(deps, filters, ["days"]), [deps, filters]);
  const heatData = useMemo(() => applyFilters(deps, filters, [DIM_KEY[rowDim], DIM_KEY[colDim]]), [deps, filters, rowDim, colDim]);
  const rainData = useMemo(() => applyFilters(deps, filters, ["stations", "hours"]), [deps, filters]);
  const mapData = useMemo(() => applyFilters(deps, filters, ["stations"]), [deps, filters]);
  const allStations = useMemo(
    () => [...new Map(deps.filter((d) => d.lat !== null && d.lon !== null).map((d) => [d.station, { station: d.station, lat: d.lat!, lon: d.lon! }])).values()],
    [deps]
  );

  const rows = {
    hours: useMemo(() => hourRows(hoursData, lateMin), [hoursData, lateMin]),
    types: useMemo(() => typeRows(typesData, lateMin), [typesData, lateMin]),
    days: useMemo(() => dayRows(daysData, lateMin), [daysData, lateMin]),
    heat: useMemo(() => crossTab(heatData, rowDim, colDim), [heatData, rowDim, colDim]),
    rain: useMemo(() => rainPoints(rainData, xvar), [rainData, xvar]),
    map: useMemo(() => stationRows(mapData, lateMin), [mapData, lateMin]),
    bins: useMemo(() => histogram(inView, bin), [inView, bin]),
    allBins: useMemo(() => histogram(deps, bin), [deps, bin]),
    explore: useMemo(() => explore(inView, exDim, exMeasure, lateMin), [inView, exDim, exMeasure, lateMin]),
  };

  const pick = useCallback((dim: Dim, value: string) => setFilters((f) => toggleDim(f, dim, dim === "hour" ? String(parseInt(value, 10)) : value)), []);
  const clear = useCallback(() => setFilters((f) => ({ ...NO_FILTERS, lateMin: f.lateMin })), []);

  const go = useCallback((i: number) => {
    const slides = deck.current?.querySelectorAll("[data-slide]");
    if (!slides?.length) return;
    slides[Math.max(0, Math.min(i, slides.length - 1))].scrollIntoView({ behavior: "smooth" });
  }, []);

  // keep `active` in step with whichever slide is mostly in view
  useEffect(() => {
    const root = deck.current;
    if (!root) return;
    const slides = [...root.querySelectorAll("[data-slide]")];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = slides.indexOf(e.target);
          setActive(i);
          slides.forEach((s, j) => s.setAttribute("data-active", String(j === i)));
        }
      },
      { root, threshold: 0.6 }
    );
    slides.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, select, textarea, summary")) return;
      if (e.key === " " && t.closest("button")) return;
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) go(active + 1);
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) go(active - 1);
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(TOTAL - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, go]);

  const failed = part?.error;
  const loadingOrFailed: Story | null = !part
    ? LOADING
    : failed !== undefined
      ? { headline: "This slide could not load its data.", body: "The API did not answer. Start it and reload the page." }
      : null;
  /** Words for a slide: loading or failure text, the "nothing matches" text, or the computed story. */
  const story = (n: number, fn: () => Story): Story => loadingOrFailed ?? (n === 0 ? NONE : fn());
  const count = (n: number) => `${n} of ${deps.length} departures in view.`;
  const chart = (n: number, render: () => ReactNode): ReactNode =>
    loadingOrFailed ? <p className="text-red-300">{failed !== undefined ? `Could not load: ${failed}` : "Loading..."}</p>
      : n === 0 ? <p className="text-cream/75">No departures match the current filters.</p> : render();

  const rowSel = filters[DIM_KEY[rowDim]].map((x) => (rowDim === "hour" ? pad(Number(x)) : String(x)));
  const colSel = filters[DIM_KEY[colDim]].map((x) => (colDim === "hour" ? pad(Number(x)) : String(x)));

  const metricHelp = (m: Metric) => METRIC_LABEL[m];

  return (
    <div className="h-dvh bg-board bg-[radial-gradient(120%_55%_at_50%_-14%,rgb(20_8_2/0.6),transparent_65%),radial-gradient(circle,rgb(255_255_255/0.18)_1.3px,transparent_1.8px)] bg-size-[100%_100%,44px_44px] font-sans text-white">
      <FilterBar filters={filters} options={options} inView={inView.length} total={deps.length} onChange={setFilters} onClear={clear} />

      <div ref={deck} className="h-dvh snap-y snap-mandatory overflow-y-auto scroll-smooth">
        <Title s={sView} all={sAll} filtered={filtered} lateMin={lateMin} />

        <Slide kicker="Distribution" story={story(inView.length, () => distStory(sView!))}
          caption="Top: departures per bin of delay. Bottom: share of departures at or below each delay."
          count={count(inView.length)}
          controls={<>
            <Seg label="Bin" value={bin} onChange={setBin} options={[[1, "1 min"], [2, "2 min"], [5, "5 min"]]} />
            <Seg label="Y axis" value={log ? "log" : "linear"} onChange={(v) => setLog(v === "log")} options={[["linear", "linear"], ["log", "log"]]} />
          </>}
          table={{ file: "distribution", head: ["From (min)", "Departures"], rows: rows.bins.map((b) => [b.from_min, b.count]) }} tall>
          {chart(inView.length, () => <Distribution bins={rows.bins} all={rows.allBins} s={sView!} bin={bin} log={log} filtered={filtered} />)}
        </Slide>

        <Slide kicker="Time of day" story={story(rows.hours.length, () => hourStory(rows.hours))}
          caption={`One bar per scheduled hour. Faded bars have fewer than ${MIN_N} departures.`}
          count={count(hoursData.length)}
          controls={<>
            <Seg label="Show" value={hourMetric} onChange={setHourMetric} options={METRICS} />
            {filters.hours.length === 1 && (
              <button onClick={() => go(STATIONS_SLIDE)} className="cursor-pointer rounded-md border border-tan/60 px-2.5 py-1 text-sm font-semibold text-tan hover:bg-tan/15">
                See {pad(filters.hours[0])} by station
              </button>
            )}
          </>}
          table={{ file: "by-hour", head: ["Hour (UTC)", "Departures", "Median", "Mean", "90th pct", `${lateMin}+ min late %`, "Cancelled"], rows: rows.hours.map((r) => [r.hour_utc, r.n, r.median_min, r.mean_min, r.p90_min, r.late_pct, r.cancellations]) }}>
          {chart(rows.hours.length, () => <HourBars data={rows.hours} metric={hourMetric} lateMin={lateMin} selected={filters.hours} onPick={(h) => pick("hour", String(h))} />)}
        </Slide>

        <Slide kicker="Train type" story={story(rows.types.length, () => typeStory(rows.types, lateMin))}
          caption={`One bar per train type, highest ${metricHelp(typeMetric)} on top. Faded types have fewer than ${MIN_N} departures.`}
          count={count(typesData.length)}
          controls={<Seg label="Show" value={typeMetric} onChange={setTypeMetric} options={METRICS} />}
          table={{ file: "by-type", head: ["Type", "Departures", "Median", "Mean", "90th pct", `${lateMin}+ min late %`], rows: rows.types.map((r) => [r.vehicle_type, r.n, r.median_min, r.mean_min, r.p90_min, r.late_pct]) }}>
          {chart(rows.types.length, () => <TypeBars data={rows.types} metric={typeMetric} lateMin={lateMin} selected={filters.types} onPick={(t) => pick("type", t)} />)}
        </Slide>

        <Slide kicker="Weather" story={story(rows.rain.length, () => rainStory(rows.rain, xvar))}
          caption="Each point is one station and hour: mean delay against a weather value, sized by departures."
          count={count(rainData.length)}
          controls={<Seg label="x axis" value={xvar} onChange={setXvar} options={[["precip", "rain"], ["wind", "wind"], ["temp", "temperature"]]} />}
          table={{ file: "weather", head: ["Station", "Hour", "Weather value", "Mean delay (min)", "Departures"], rows: rows.rain.map((p) => [p.station, pad(p.hour), p.x, p.delay_min, p.n]) }}>
          {chart(rows.rain.length, () => <RainScatter data={rows.rain} xvar={xvar} selected={{ stations: filters.stations, hours: filters.hours }}
            onPick={(station, hour) => { pick("station", station); pick("hour", String(hour)); }} />)}
        </Slide>

        <Slide kicker="Map" story={story(rows.map.length, () => mapStory(rows.map))}
          caption="One circle per station. Size is departures, fill is the chosen metric, a blue ring is rain."
          count={count(mapData.length)}
          controls={<Seg label="Fill" value={mapMetric} onChange={setMapMetric} options={METRICS} />}
          table={{ file: "stations", head: ["Station", "Departures", "Median", "Mean", "90th pct", `${lateMin}+ min late %`, "Cancelled", "Rain (mm/h)", "Wind (km/h)", "Temp (°C)"], rows: rows.map.map((r) => [r.station, r.n, r.median_min, r.mean_min, r.p90_min, r.late_pct, r.cancellations, r.precip ?? "", r.wind ?? "", r.temp ?? ""]) }} tall>
          {chart(rows.map.length, () => <BelgiumMap rows={rows.map} all={allStations} metric={mapMetric} lateMin={lateMin} selected={filters.stations} onPick={(st) => pick("station", st)} />)}
        </Slide>

        <Slide kicker="Over time" story={story(rows.days.length, () => dayStory(rows.days))}
          caption="Per day in UTC, with departures per day below."
          count={count(daysData.length)}
          controls={<>
            <Check label="median" checked={dayShow.median} onChange={(v) => setDayShow({ ...dayShow, median: v })} />
            <Check label="mean" checked={dayShow.mean} onChange={(v) => setDayShow({ ...dayShow, mean: v })} />
            <Check label="90th percentile band" checked={dayShow.band} onChange={(v) => setDayShow({ ...dayShow, band: v })} />
          </>}
          table={{ file: "by-day", head: ["Day", "Departures", "Median", "Mean", "90th pct", `${lateMin}+ min late %`], rows: rows.days.map((r) => [r.day, r.n, r.median_min, r.mean_min, r.p90_min, r.late_pct]) }} tall>
          {chart(rows.days.length, () => <DayChart data={rows.days} show={dayShow} lateMin={lateMin} selected={filters.days} onPick={(d) => setFilters((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] }))} />)}
        </Slide>

        <Slide kicker="Stations" story={story(rows.heat.length, () => heatStory(rows.heat))}
          caption={`Mean delay in minutes, highest first. Hatched cells have fewer than ${MIN_CELL_N} departures.`}
          count={count(heatData.length)}
          controls={<>
            <Select label="Rows" value={rowDim} onChange={(v) => { setRowDim(v); if (v === colDim) setColDim(HEAT_DIMS.find(([d]) => d !== v)![0]); }} options={HEAT_DIMS} />
            <Select label="Columns" value={colDim} onChange={(v) => { setColDim(v); if (v === rowDim) setRowDim(HEAT_DIMS.find(([d]) => d !== v)![0]); }} options={HEAT_DIMS} />
          </>}
          table={{ file: "heatmap", head: [rowDim, colDim, "Mean delay (min)", "Departures"], rows: rows.heat.map((c) => [c.row, c.col, c.avg_delay_min, c.n]) }}>
          {chart(rows.heat.length, () => <Heatmap data={rows.heat} rowDim={rowDim} colDim={colDim} selected={{ rows: rowSel, cols: colSel }} onPick={pick} />)}
        </Slide>

        <Slide kicker="Explore"
          story={story(rows.explore.length, () => ({
            headline: `${cap(MEASURES.find(([m]) => m === exMeasure)![1])} by ${EXPLORE_DIMS.find(([d]) => d === exDim)![1]}, for the ${inView.length} departures in view.`,
            body: "Pick any dimension, measure and chart type. The filters above still apply, and the same numbers sit in the table below the chart.",
          }))}
          caption="Your own chart: one value per group."
          count={count(inView.length)}
          controls={<>
            <Select label="Group by" value={exDim} onChange={setExDim} options={EXPLORE_DIMS} />
            <Select label="Measure" value={exMeasure} onChange={setExMeasure} options={MEASURES} />
            <Seg label="Chart" value={exKind} onChange={setExKind} options={[["bar", "bars"], ["line", "line"]]} />
          </>}
          table={{ file: "explore", head: [exDim, exMeasure, "Departures"], rows: rows.explore.map((r) => [r.key, r.value, r.n]) }}>
          {chart(rows.explore.length, () => <ExploreChart rows={rows.explore} kind={exKind}
            yLabel={MEASURES.find(([m]) => m === exMeasure)![1]} xLabel={EXPLORE_DIMS.find(([d]) => d === exDim)![1]} />)}
        </Slide>

        <Pipeline s={sAll} />
      </div>

      <nav className="fixed right-5 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-3 md:flex" aria-label="Slides">
        {Array.from({ length: TOTAL }, (_, i) => (
          <button
            key={i}
            onClick={() => go(i)}
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === active}
            className={`h-3 w-3 cursor-pointer rounded-full border border-tan transition-colors ${i === active ? "bg-tan" : "bg-transparent hover:bg-tan/40"}`}
          />
        ))}
      </nav>
    </div>
  );
}
