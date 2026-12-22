import { useState } from "react";
import { METRIC_LABEL, metricUnit, metricValue } from "../../lib/metrics.ts";
import { MIN_N } from "../../lib/story.ts";
import type { Metric, StationRow } from "../../lib/types.ts";

const BELGIUM: [number, number][] = [
  [2.54, 51.09], [2.75, 51.15], [2.92, 51.23], [3.12, 51.31], [3.2, 51.34], [3.37, 51.37],
  [3.58, 51.29], [3.85, 51.21], [4.06, 51.27], [4.23, 51.36], [4.38, 51.42], [4.47, 51.47],
  [4.78, 51.5], [5.03, 51.47], [5.1, 51.4], [5.22, 51.3], [5.48, 51.3], [5.57, 51.22],
  [5.74, 51.18], [5.77, 51.1], [5.75, 50.97], [5.7, 50.8], [5.69, 50.76], [5.92, 50.73],
  [6.02, 50.75], [6.1, 50.6], [6.25, 50.45], [6.28, 50.32], [6.17, 50.17], [6.02, 50.16],
  [5.85, 49.98], [5.73, 49.83], [5.82, 49.55], [5.55, 49.53], [5.3, 49.62], [5.08, 49.78],
  [4.87, 49.9], [4.85, 50.1], [4.8, 50.17], [4.68, 49.99], [4.5, 49.95], [4.2, 49.96],
  [4.12, 50.25], [3.95, 50.35], [3.65, 50.4], [3.62, 50.49], [3.45, 50.6], [3.35, 50.62],
  [3.25, 50.7], [3.1, 50.78], [2.87, 50.8], [2.72, 50.86], [2.6, 50.91],
];

const SCALE = 250;
const KX = Math.cos((50.6 * Math.PI) / 180);
const project = (lon: number, lat: number): [number, number] => [10 + (lon - 2.45) * KX * SCALE, 8 + (51.55 - lat) * SCALE];
const OUTLINE = BELGIUM.map(([lon, lat], i) => `${i ? "L" : "M"}${project(lon, lat).map((v) => v.toFixed(1)).join(",")}`).join("") + "Z";

const shortName = (station: string): string => station.split("/")[0];
const radius = (departures: number): number => 6 + 1.6 * Math.sqrt(departures);
const fill = (value: number, max: number): string => `color-mix(in oklab, var(--chart-delay) ${Math.round(18 + 82 * Math.max(0, Math.min(value / max, 1)))}%, transparent)`;

type BelgiumMapProps = {
  rows: StationRow[];
  all: { station: string; lat: number; lon: number }[];
  metric: Metric;
  lateMin: number;
  selected: string[];
  onPick: (station: string) => void;
  compact?: boolean;
};

export function BelgiumMap({ rows, all, metric, lateMin, selected, onPick, compact = false }: BelgiumMapProps) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...rows.map((r) => metricValue(r, metric)), 0.1);
  const anySelected = selected.length > 0;
  const shown = rows.find((r) => r.station === (hover ?? selected[selected.length - 1]));
  const inView = new Set(rows.map((r) => r.station));

  return (
    <div className="relative size-full">
      <svg viewBox="0 0 640 540" className="size-full" role="img" aria-label="Map of Belgium with one circle per station">
        <path d={OUTLINE} fill="var(--chart-mark-dim)" fillOpacity={0.35} stroke="var(--chart-axis)" strokeOpacity={0.6} strokeWidth={1.5} strokeLinejoin="round" />

        {all
          .filter((s) => !inView.has(s.station))
          .map((s) => {
            const [x, y] = project(s.lon, s.lat);
            return (
              <circle key={s.station} cx={x} cy={y} r={4} fill="none" stroke="var(--chart-axis)" strokeDasharray="2 2">
                <title>{`${s.station}: no departures in view`}</title>
              </circle>
            );
          })}

        {rows.map((r) => {
          const [x, y] = project(r.lon, r.lat);
          const rad = radius(r.n);
          const on = selected.includes(r.station);
          const left = r.lon < 4.5;
          const rain = r.precip ?? 0;
          return (
            <g
              key={r.station}
              role="button"
              tabIndex={0}
              aria-label={`${r.station}: ${METRIC_LABEL[metric]} ${metricValue(r, metric)}${metricUnit(metric)}`}
              aria-pressed={on}
              onClick={() => onPick(r.station)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onPick(r.station);
                }
              }}
              onMouseEnter={() => setHover(r.station)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(r.station)}
              onBlur={() => setHover(null)}
              className="cursor-pointer outline-hidden focus-visible:[&>circle:last-of-type]:stroke-[var(--color-text-primary)]"
              opacity={anySelected && !on ? 0.3 : 1}
            >
              {rain > 0 && <circle cx={x} cy={y} r={rad + 4} fill="none" stroke="var(--chart-rain)" strokeWidth={Math.min(2 + rain * 2, 8)} />}
              <circle cx={x} cy={y} r={rad} fill={fill(metricValue(r, metric), max)} stroke={on ? "var(--color-text-primary)" : "var(--color-bg-primary)"} strokeWidth={on ? 3 : 2} opacity={r.n < MIN_N ? 0.55 : 1} />
              <text
                x={left ? x - rad - 6 : x + rad + 6}
                y={y + 4}
                textAnchor={left ? "end" : "start"}
                fontSize={13}
                fontWeight={600}
                fill="var(--color-text-secondary)"
                stroke="var(--color-bg-primary)"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {shortName(r.station)}
              </text>
            </g>
          );
        })}
      </svg>

      {(shown || !compact) && (
      <aside className="absolute bottom-0 left-0 w-52 rounded-lg bg-primary/90 p-3 text-xs text-secondary shadow-lg ring-1 ring-secondary backdrop-blur-sm">
        {shown ? (
          <>
            <h3 className="text-sm font-bold text-primary">{shortName(shown.station)}</h3>
            <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
              <Row label="departures" value={String(shown.n)} />
              <Row label="median, mean" value={`${shown.median_min}, ${shown.mean_min} min`} />
              <Row label="90th pct" value={`${shown.p90_min} min`} />
              <Row label={`${lateMin}+ min late`} value={`${shown.late_pct}%`} />
              <Row label="cancelled" value={String(shown.cancellations)} />
              <Row label="rain" value={`${shown.precip ?? "n/a"} mm/h`} />
              <Row label="wind" value={`${shown.wind ?? "n/a"} km/h`} />
              <Row label="temperature" value={`${shown.temp ?? "n/a"} °C`} />
            </dl>
            <p className="mt-2 font-semibold text-primary">{shown.types.map(([type, n]) => `${type} ${n}`).join(", ")}</p>
          </>
        ) : (
          <ul className="flex flex-col gap-1">
            <li>Size: departures.</li>
            <li>
              Fill: {METRIC_LABEL[metric]}, up to {max.toFixed(1)}
              {metricUnit(metric)}.
            </li>
            <li>
              <span className="font-semibold text-brand-secondary">Blue ring</span>: rain.
            </li>
            <li>Hover for numbers, click to select.</li>
          </ul>
        )}
      </aside>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-tertiary">{label}</dt>
      <dd className="text-right font-semibold text-primary">{value}</dd>
    </>
  );
}
