import type { ReactNode } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { binStart } from "./agg.ts";
import { ecdf, trendLine } from "./stats.ts";
import { MIN_CELL_N, MIN_N } from "./story.ts";
import type { DayRow, DistBin, Dim, HeatCell, HourRow, Metric, RainPoint, Stats, Summary, TypeRow, XVar } from "./types.ts";

// Charts sit straight on the brown board. Tan is delay (a lighter tan is the 90th percentile), light blue is weather.
const TAN = "#e6dbac";
const TAN_SOFT = "rgba(230,219,172,0.5)";
const RAIN = "#9cc7e0";
const WHITE = "#ffffff";
const BOARD = "#4b2e1c";
const GRID = "rgba(255,255,255,0.12)";
const AXIS = { stroke: "rgba(255,255,255,0.3)" };
const TICK = { fill: "#eadfc6", fontSize: 13, fontFamily: "Montserrat, sans-serif" };
const MARGIN = { top: 8, right: 16, bottom: 24, left: 8 };
const TOOLTIP_BOX = "rounded-lg border border-white/20 bg-deep px-3 py-2 text-sm text-cream shadow-lg";
const CURSOR = { fill: "rgba(255,255,255,0.07)" };

export const METRIC_LABEL: Record<Metric, string> = { p90: "90th percentile", median: "median", mean: "mean", late: "late share" };

export function metricValue(r: Stats, m: Metric): number {
  return { p90: r.p90_min, median: r.median_min, mean: r.mean_min, late: r.late_pct }[m];
}

const axisTitle = (m: Metric, lateMin: number): string => (m === "late" ? `Share ${lateMin}+ min late (%)` : `${m === "p90" ? "90th pct" : METRIC_LABEL[m]} delay (min)`);

/** A mark is dimmed when something is selected and this mark is not part of it. */
const dim = (picked: boolean, any: boolean, small = false): number => (any && !picked ? 0.25 : small ? 0.35 : 1);

function axisLabel(value: string, vertical = false) {
  return {
    value,
    angle: vertical ? -90 : 0,
    position: vertical ? ("insideLeft" as const) : ("insideBottom" as const),
    offset: vertical ? 8 : -6,
    fill: "#eadfc6",
    fontSize: 13,
  };
}

/** Tooltip body: a title and one line per fact. */
function Tip({ active, title, lines }: { active?: boolean; title: string; lines: string[] }) {
  if (!active) return null;
  return (
    <div className={TOOLTIP_BOX}>
      <div className="mb-1 font-bold">{title}</div>
      {lines.map((l) => (
        <div key={l}>{l}</div>
      ))}
    </div>
  );
}

const statLines = (r: Stats, lateMin: number) => [
  `${r.n} departures`,
  `median ${r.median_min} min`,
  `mean ${r.mean_min} min`,
  `90th percentile ${r.p90_min} min`,
  `${r.late_pct}% at ${lateMin}+ min`,
];

/** A swatch plus words, for the legends of charts that Recharts cannot label itself. */
function Key({ items }: { items: { swatch: ReactNode; text: string }[] }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium text-cream/90">
      {items.map((i) => (
        <li key={i.text} className="flex items-center gap-2">
          {i.swatch}
          {i.text}
        </li>
      ))}
    </ul>
  );
}

const dash = (color: string, style: "solid" | "dashed") => (
  <span className="inline-block w-6 border-t-2" style={{ borderColor: color, borderStyle: style }} />
);
const dot = (color: string) => <span className="inline-block h-3 w-3 rounded-full" style={{ background: color }} />;
const box = (color: string) => <span className="inline-block h-3 w-4 rounded-sm" style={{ background: color }} />;

type Pick<T> = (value: T) => void;

// ---------- distribution ----------

type DistributionProps = { bins: DistBin[]; all: DistBin[]; s: Summary; bin: number; log: boolean; filtered: boolean };

/** Histogram of delays with median and 90th percentile lines, and below it the cumulative share against all departures. */
export function Distribution({ bins, all, s, bin, log, filtered }: DistributionProps) {
  const allCurve = ecdf(all);
  const curve = ecdf(bins).map((p, i) => ({ ...p, all: allCurve[i].share }));
  return (
    <div className="flex h-full flex-col">
      <Key items={[
        { swatch: dash(WHITE, "solid"), text: `median ${s.median_min} min` },
        { swatch: dash(WHITE, "dashed"), text: `90% within ${s.p90_min} min` },
        ...(filtered ? [{ swatch: dash("rgba(255,255,255,0.55)", "dashed"), text: "all departures (lower chart)" }] : []),
      ]} />
      <div className="min-h-0 flex-[3]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bins} margin={{ ...MARGIN, bottom: 4 }} barCategoryGap={log ? 1 : 2}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="from_min" tick={TICK} {...AXIS} interval={bin === 1 ? 4 : 0} />
            <YAxis tick={TICK} {...AXIS} scale={log ? "symlog" : "auto"} label={axisLabel(log ? "Departures (log)" : "Departures", true)} />
            <Tooltip content={(p) => <Tip active={p.active} title={`${p.label} to ${Number(p.label) + bin} min late`} lines={[`${p.payload?.[0]?.value} departures`]} />} cursor={CURSOR} />
            <Bar dataKey="count" name="Departures" fill={TAN} radius={[3, 3, 0, 0]} />
            <ReferenceLine x={binStart(s.median_min, bin)} stroke={WHITE} strokeWidth={2} />
            <ReferenceLine x={binStart(s.p90_min, bin)} stroke={WHITE} strokeWidth={2} strokeDasharray="6 4" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="min-h-0 flex-[2]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={curve} margin={MARGIN}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="minutes" tick={TICK} {...AXIS} interval={bin === 1 ? 4 : 0} label={axisLabel("Delay (minutes, clipped at -5 and 30)")} />
            <YAxis tick={TICK} {...AXIS} domain={[0, 100]} unit="%" label={axisLabel("Share (%)", true)} />
            <Tooltip content={(p) => <Tip active={p.active} title={`${p.label} min or less`} lines={[`${p.payload?.[0]?.value}% of the departures in view`]} />} cursor={{ stroke: "rgba(255,255,255,0.3)" }} />
            <ReferenceLine y={90} stroke="rgba(255,255,255,0.4)" strokeDasharray="3 3" />
            {filtered && <Line type="stepAfter" dataKey="all" stroke="rgba(255,255,255,0.55)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />}
            <Line type="stepAfter" dataKey="share" stroke={TAN} strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------- by hour ----------

/** Tick with the hour on top and the sample size underneath. */
function HourTick({ x = 0, y = 0, payload, n }: { x?: number; y?: number; payload?: { value: number }; n: Map<number, number> }) {
  const h = payload?.value ?? 0;
  return (
    <text x={x} y={y + 14} textAnchor="middle" fill="#eadfc6" fontSize={13} fontFamily="Montserrat, sans-serif">
      <tspan x={x}>{h}</tspan>
      <tspan x={x} dy={16} fontSize={11} opacity={0.75}>{`n=${n.get(h) ?? 0}`}</tspan>
    </text>
  );
}

type HourBarsProps = { data: HourRow[]; metric: Metric; lateMin: number; selected: number[]; onPick: Pick<number> };

/** One bar per hour for the chosen metric. For the 90th percentile the median shows as a labelled dot. */
export function HourBars({ data, metric, lateMin, selected, onPick }: HourBarsProps) {
  const n = new Map(data.map((r) => [r.hour_utc, r.n]));
  const rows = data.map((r) => ({ ...r, value: metricValue(r, metric) }));
  const any = selected.length > 0;
  return (
    <div className="flex h-full flex-col">
      <Key items={[
        ...(metric === "p90" ? [{ swatch: dot(TAN), text: "median" }] : []),
        { swatch: box(TAN_SOFT), text: METRIC_LABEL[metric] },
        { swatch: <span className="text-xs text-cream/70">click a bar to select an hour</span>, text: "" },
      ]} />
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ ...MARGIN, bottom: 36 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="hour_utc" tick={<HourTick n={n} />} height={44} {...AXIS} label={axisLabel("Hour (UTC) and departures")} />
            <YAxis tick={TICK} {...AXIS} label={axisLabel(axisTitle(metric, lateMin), true)} />
            <Tooltip content={(p) => { const r = p.payload?.[0]?.payload as HourRow | undefined; return r && <Tip active={p.active} title={`${r.hour_utc}:00 UTC`} lines={[...statLines(r, lateMin), `${r.cancellations} cancelled`]} />; }} cursor={CURSOR} />
            <Bar dataKey="value" name={METRIC_LABEL[metric]} fill={TAN_SOFT} stroke={TAN} radius={[4, 4, 0, 0]} maxBarSize={72} minPointSize={3} cursor="pointer" onClick={(_: unknown, i: number) => onPick(rows[i].hour_utc)}>
              {rows.map((r) => <Cell key={r.hour_utc} fillOpacity={dim(selected.includes(r.hour_utc), any, r.n < MIN_N)} />)}
            </Bar>
            {metric === "p90" && (
              <Line dataKey="median_min" name="Median" stroke="none" dot={{ r: 6, fill: TAN, stroke: BOARD, strokeWidth: 2 }} activeDot={false} isAnimationActive={false}>
                <LabelList dataKey="median_min" position="top" offset={10} fill="#f6f0e1" fontSize={12} />
              </Line>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------- by train type ----------

type TypeBarsProps = { data: TypeRow[]; metric: Metric; lateMin: number; selected: string[]; onPick: Pick<string> };

/** Horizontal bars per train type, highest value on top. */
export function TypeBars({ data, metric, lateMin, selected, onPick }: TypeBarsProps) {
  const rows = data
    .map((r) => ({ ...r, value: metricValue(r, metric), label: `${r.vehicle_type} (n=${r.n})` }))
    .sort((a, b) => b.value - a.value);
  const any = selected.length > 0;
  return (
    <div className="flex h-full flex-col">
      <Key items={[
        ...(metric === "p90" ? [{ swatch: box(TAN), text: "median" }] : []),
        { swatch: box(TAN_SOFT), text: METRIC_LABEL[metric] },
        { swatch: <span className="text-xs text-cream/70">click a bar to select a type</span>, text: "" },
      ]} />
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ ...MARGIN, left: 24, right: 36 }} barCategoryGap={6}>
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" tick={TICK} {...AXIS} label={axisLabel(axisTitle(metric, lateMin))} />
            <YAxis type="category" dataKey="label" tick={TICK} {...AXIS} width={110} />
            <Tooltip content={(p) => { const r = p.payload?.[0]?.payload as TypeRow | undefined; return r && <Tip active={p.active} title={r.vehicle_type} lines={statLines(r, lateMin)} />; }} cursor={CURSOR} />
            {metric === "p90" && (
              <Bar dataKey="median_min" name="Median" fill={TAN} radius={[0, 4, 4, 0]} maxBarSize={18} cursor="pointer" onClick={(_: unknown, i: number) => onPick(rows[i].vehicle_type)}>
                {rows.map((r) => <Cell key={r.vehicle_type} fillOpacity={dim(selected.includes(r.vehicle_type), any, r.n < MIN_N)} />)}
              </Bar>
            )}
            <Bar dataKey="value" name={METRIC_LABEL[metric]} fill={TAN_SOFT} stroke={TAN} radius={[0, 4, 4, 0]} maxBarSize={18} minPointSize={3} cursor="pointer" onClick={(_: unknown, i: number) => onPick(rows[i].vehicle_type)}>
              {rows.map((r) => <Cell key={r.vehicle_type} fillOpacity={dim(selected.includes(r.vehicle_type), any, r.n < MIN_N)} />)}
              <LabelList dataKey="value" position="right" fill="#f6f0e1" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------- weather ----------

const X_LABEL: Record<XVar, string> = { precip: "Precipitation (mm/h)", wind: "Wind speed (km/h)", temp: "Temperature (°C)" };

/** What the weather slide shows while every recorded hour is dry: the baseline, as plain numbers. */
function DryBaseline({ points }: { points: RainPoint[] }) {
  const total = points.reduce((a, p) => a + p.n, 0);
  const mean = total ? points.reduce((a, p) => a + p.delay_min * p.n, 0) / total : 0;
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      <div className="text-7xl font-bold tracking-tight text-rain">{mean.toFixed(2)} min</div>
      <p className="text-lg font-medium text-cream/90">
        average delay in dry hours, {total} departures in {points.length} station-hours, 0 mm of rain in every one. Switch the x axis to wind or temperature to see a scatter now.
      </p>
    </div>
  );
}

type RainProps = { data: RainPoint[]; xvar: XVar; selected: { stations: string[]; hours: number[] }; onPick: (station: string, hour: number) => void };

/** Scatter of a weather value against delay, dot size by departures, with a least-squares trend line. */
export function RainScatter({ data, xvar, selected, onPick }: RainProps) {
  if (xvar === "precip" && !data.some((p) => p.x > 0)) return <DryBaseline points={data} />;
  const trend = trendLine(data);
  const any = selected.stations.length + selected.hours.length > 0;
  const picked = (p: RainPoint) =>
    (selected.stations.length === 0 || selected.stations.includes(p.station)) && (selected.hours.length === 0 || selected.hours.includes(p.hour));
  return (
    <div className="flex h-full flex-col">
      <Key items={[
        { swatch: dot(RAIN), text: "station-hour, size is departures" },
        ...(trend ? [{ swatch: dash(WHITE, "dashed"), text: "least-squares trend" }] : []),
        { swatch: <span className="text-xs text-cream/70">click a dot to select its station and hour</span>, text: "" },
      ]} />
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={MARGIN}>
            <CartesianGrid stroke={GRID} />
            <XAxis type="number" dataKey="x" name={X_LABEL[xvar]} tick={TICK} {...AXIS} label={axisLabel(X_LABEL[xvar])} />
            <YAxis type="number" dataKey="delay_min" name="Mean delay" tick={TICK} {...AXIS} label={axisLabel("Mean delay (min)", true)} />
            <ZAxis type="number" dataKey="n" range={[50, 320]} name="Departures" />
            <Tooltip cursor={{ stroke: "rgba(255,255,255,0.3)", strokeDasharray: "3 3" }} contentStyle={{ background: "#2e1b0f", border: "1px solid rgba(255,255,255,0.2)", color: "#f6f0e1" }} />
            <Scatter data={data} fill={RAIN} stroke={BOARD} strokeWidth={2} cursor="pointer" onClick={(_: unknown, i: number) => onPick(data[i].station, data[i].hour)}>
              {data.map((p, i) => <Cell key={i} fillOpacity={dim(picked(p), any) * 0.75} />)}
            </Scatter>
            {trend && <Scatter data={trend} dataKey="y" line={{ stroke: WHITE, strokeWidth: 2, strokeDasharray: "6 4" }} shape={() => <g />} legendType="none" />}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------- per day ----------

export type DayShow = { median: boolean; mean: boolean; band: boolean };
type DayProps = { data: DayRow[]; show: DayShow; lateMin: number; selected: string[]; onPick: Pick<string> };

/** Per day: median line, mean line and a band up to the 90th percentile, with departures per day underneath. */
export function DayChart({ data, show, lateMin, selected, onPick }: DayProps) {
  const rows = data.map((d) => ({ ...d, band: [d.median_min, d.p90_min] as [number, number] }));
  const any = selected.length > 0;
  return (
    <div className="flex h-full flex-col">
      <Key items={[
        ...(show.median ? [{ swatch: dash(TAN, "solid"), text: "median" }] : []),
        ...(show.mean ? [{ swatch: dash(WHITE, "dashed"), text: "mean" }] : []),
        ...(show.band ? [{ swatch: box(TAN_SOFT), text: "median to 90th percentile (dot marks the 90th)" }] : []),
      ]} />
      <div className="min-h-0 flex-[3]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ ...MARGIN, right: 28, bottom: 4 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="day" tick={TICK} {...AXIS} hide />
            <YAxis tick={TICK} {...AXIS} label={axisLabel("Delay (min)", true)} />
            <Tooltip content={(p) => { const r = p.payload?.[0]?.payload as DayRow | undefined; return r && <Tip active={p.active} title={r.day} lines={statLines(r, lateMin)} />; }} cursor={{ stroke: "rgba(255,255,255,0.3)" }} />
            {show.band && <Area dataKey="band" stroke="none" fill={TAN_SOFT} activeDot={false} legendType="none" />}
            {show.band && <Line dataKey="p90_min" stroke="none" dot={{ r: 5, fill: BOARD, stroke: TAN, strokeWidth: 2 }} activeDot={false} legendType="none" />}
            {show.median && <Line type="monotone" dataKey="median_min" stroke={TAN} strokeWidth={2.5} dot={{ r: 5, fill: TAN, stroke: BOARD, strokeWidth: 2 }} />}
            {show.mean && <Line type="monotone" dataKey="mean_min" stroke={WHITE} strokeWidth={2} strokeDasharray={rows.length > 1 ? "6 4" : undefined} dot={{ r: 5, fill: WHITE, stroke: BOARD, strokeWidth: 2 }} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ ...MARGIN, right: 28, top: 0 }}>
            <XAxis dataKey="day" tick={TICK} {...AXIS} label={axisLabel("Day (UTC), click to select")} />
            <YAxis tick={TICK} {...AXIS} width={48} allowDecimals={false} tickCount={3} domain={[0, "auto"]} />
            <Tooltip content={(p) => <Tip active={p.active} title={String(p.label)} lines={[`${p.payload?.[0]?.value} departures`]} />} cursor={CURSOR} />
            <Bar dataKey="n" name="Departures" fill={TAN_SOFT} stroke={TAN} radius={[3, 3, 0, 0]} maxBarSize={56} cursor="pointer" onClick={(_: unknown, i: number) => onPick(rows[i].day)}>
              {rows.map((r) => <Cell key={r.day} fillOpacity={dim(selected.includes(r.day), any)} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------- heatmap ----------

/** Blend from a light brown to tan: more delay, lighter cell. */
export function shade(value: number, max: number): string {
  const t = max > 0 ? Math.min(Math.max(value, 0) / max, 1) : 0;
  const from = [96, 64, 44];
  const to = [230, 219, 172];
  return `rgb(${from.map((c, i) => Math.round(c + (to[i] - c) * t)).join(",")})`;
}

const HATCH = "repeating-linear-gradient(45deg, rgba(255,255,255,0.18) 0 3px, transparent 3px 7px)";

type HeatmapProps = {
  data: HeatCell[];
  rowDim: Dim;
  colDim: Dim;
  selected: { rows: string[]; cols: string[] };
  onPick: (dim: Dim, label: string) => void;
};

/** Heatmap grid: one dimension down (highest mean first), one across, lighter tan for a longer mean delay, hatched when n is small. */
export function Heatmap({ data, rowDim, colDim, selected, onPick }: HeatmapProps) {
  const total = new Map<string, { sum: number; n: number }>();
  for (const c of data) {
    const e = total.get(c.row) ?? { sum: 0, n: 0 };
    total.set(c.row, { sum: e.sum + c.avg_delay_min * c.n, n: e.n + c.n });
  }
  const mean = (r: string) => total.get(r)!.sum / total.get(r)!.n;
  const rows = [...total.keys()].sort((a, b) => mean(b) - mean(a));
  const cols = [...new Set(data.map((c) => c.col))].sort();
  const cell = new Map(data.map((c) => [`${c.row}\u0000${c.col}`, c]));
  const max = Math.max(...data.map((c) => c.avg_delay_min));
  const any = selected.rows.length + selected.cols.length > 0;
  const picked = (r: string, c: string) => (selected.rows.length === 0 || selected.rows.includes(r)) && (selected.cols.length === 0 || selected.cols.includes(c));

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto pr-1">
      <Key items={[
        { swatch: <span className="inline-block h-3 w-16 rounded-sm" style={{ background: `linear-gradient(90deg, ${shade(0, max)}, ${shade(max, max)})` }} />, text: `0 to ${max.toFixed(1)} min mean delay` },
        { swatch: <span className="inline-block h-3 w-4 rounded-sm bg-white/10" style={{ backgroundImage: HATCH }} />, text: `fewer than ${MIN_CELL_N} departures` },
        { swatch: <span className="text-xs text-cream/70">click a cell or a label to select</span>, text: "" },
      ]} />
      <div
        className="grid gap-1 text-xs font-semibold"
        style={{ gridTemplateColumns: `minmax(110px, 190px) repeat(${cols.length}, minmax(0, 1fr))` }}
        role="table"
        aria-label="Mean delay in minutes by two dimensions"
      >
        <div />
        {cols.map((c) => (
          <button key={c} title={c} onClick={() => onPick(colDim, c)} className={`cursor-pointer truncate text-center ${selected.cols.includes(c) ? "text-tan" : "text-cream/80"}`}>{c}</button>
        ))}
        {rows.map((r) => (
          <HeatRow key={r} row={r} cols={cols} cell={cell} max={max} any={any} picked={picked}
            rowSelected={selected.rows.includes(r)} onRow={() => onPick(rowDim, r)} onCell={(c) => { onPick(rowDim, r); onPick(colDim, c); }} />
        ))}
      </div>
    </div>
  );
}

type HeatRowProps = {
  row: string;
  cols: string[];
  cell: Map<string, HeatCell>;
  max: number;
  any: boolean;
  picked: (r: string, c: string) => boolean;
  rowSelected: boolean;
  onRow: () => void;
  onCell: (col: string) => void;
};

function HeatRow({ row, cols, cell, max, any, picked, rowSelected, onRow, onCell }: HeatRowProps) {
  return (
    <>
      <button onClick={onRow} className={`cursor-pointer self-center truncate pr-2 text-left ${rowSelected ? "text-tan" : "text-cream/80"}`}>{row}</button>
      {cols.map((col) => {
        const c = cell.get(`${row}\u0000${col}`);
        const thin = c !== undefined && c.n < MIN_CELL_N;
        const light = c !== undefined && c.avg_delay_min / max > 0.5;
        return (
          <button
            key={col}
            onClick={() => onCell(col)}
            className={`flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-sm ${light ? "text-deep" : "text-cream"}`}
            style={{
              backgroundColor: c === undefined ? "rgba(255,255,255,0.05)" : shade(c.avg_delay_min, max),
              backgroundImage: thin ? HATCH : undefined,
              opacity: dim(picked(row, col), any),
            }}
            title={c === undefined ? "no departures" : `${row}, ${col}: mean ${c.avg_delay_min} min, ${c.n} departures`}
          >
            {c === undefined ? "" : c.avg_delay_min.toFixed(1)}
          </button>
        );
      })}
    </>
  );
}

// ---------- explore ----------

type ExploreProps = { rows: { key: string; value: number; n: number }[]; kind: "bar" | "line"; yLabel: string; xLabel: string };

/** Free-form chart for the Explore slide: one value per group of the chosen dimension. */
export function ExploreChart({ rows, kind, yLabel, xLabel }: ExploreProps) {
  const tip = (p: { active?: boolean; payload?: readonly { payload?: unknown }[] }) => {
    const r = p.payload?.[0]?.payload as { key: string; value: number; n: number } | undefined;
    return r && <Tip active={p.active} title={r.key} lines={[`${yLabel}: ${r.value}`, `${r.n} departures`]} />;
  };
  return (
    <ResponsiveContainer width="100%" height="100%">
      {kind === "bar" ? (
        <BarChart data={rows} margin={MARGIN}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="key" tick={TICK} {...AXIS} interval={0} label={axisLabel(xLabel)} />
          <YAxis tick={TICK} {...AXIS} label={axisLabel(yLabel, true)} />
          <Tooltip content={tip} cursor={CURSOR} />
          <Bar dataKey="value" fill={TAN_SOFT} stroke={TAN} radius={[4, 4, 0, 0]} maxBarSize={64} minPointSize={3}>
            <LabelList dataKey="value" position="top" fill="#f6f0e1" fontSize={12} />
          </Bar>
        </BarChart>
      ) : (
        <LineChart data={rows} margin={{ ...MARGIN, right: 28 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="key" tick={TICK} {...AXIS} interval={0} label={axisLabel(xLabel)} />
          <YAxis tick={TICK} {...AXIS} label={axisLabel(yLabel, true)} />
          <Tooltip content={tip} cursor={{ stroke: "rgba(255,255,255,0.3)" }} />
          <Line type="monotone" dataKey="value" stroke={TAN} strokeWidth={2.5} dot={{ r: 5, fill: TAN, stroke: BOARD, strokeWidth: 2 }}>
            <LabelList dataKey="value" position="top" offset={10} fill="#f6f0e1" fontSize={12} />
          </Line>
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}
