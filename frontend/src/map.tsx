import { useState } from "react";
import { metricValue, METRIC_LABEL, shade } from "./charts.tsx";
import { MIN_N } from "./story.ts";
import type { Metric, StationRow } from "./types.ts";

// A simplified outline of Belgium as [longitude, latitude], clockwise from De Panne.
// shortcut: about 60 points drawn by hand, good for a schematic map but not for measuring, swap in a GeoJSON border if exact shapes matter.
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

// Plain equirectangular projection, with longitude shrunk by cos(latitude) so Belgium keeps its shape.
const SCALE = 250;
const KX = Math.cos((50.6 * Math.PI) / 180);
const project = (lon: number, lat: number): [number, number] => [10 + (lon - 2.45) * KX * SCALE, 8 + (51.55 - lat) * SCALE];
const OUTLINE = BELGIUM.map(([lon, lat], i) => `${i ? "L" : "M"}${project(lon, lat).map((v) => v.toFixed(1)).join(",")}`).join("") + "Z";

const RAIN = "#9cc7e0";
const BOARD = "#4b2e1c";

const shortName = (s: string): string => s.split("/")[0];
const radius = (n: number): number => 6 + 1.6 * Math.sqrt(n);

type Props = {
  rows: StationRow[];
  /** Every station that has coordinates, so stations outside the current filters still show as faint dots. */
  all: { station: string; lat: number; lon: number }[];
  metric: Metric;
  lateMin: number;
  selected: string[];
  onPick: (station: string) => void;
};

/** Belgium with one circle per station: size is departures, fill is the chosen delay metric, a blue ring is rain. */
export function BelgiumMap({ rows, all, metric, lateMin, selected, onPick }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...rows.map((r) => metricValue(r, metric)), 0.1);
  const any = selected.length > 0;
  const shown = rows.find((r) => r.station === (hover ?? selected[selected.length - 1]));
  const inView = new Set(rows.map((r) => r.station));

  return (
    <div className="relative h-full">
      <svg viewBox="0 0 640 540" className="h-full w-full" role="img" aria-label="Map of Belgium with one circle per station">
        <path d={OUTLINE} fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} strokeLinejoin="round" />
        {all.filter((s) => !inView.has(s.station)).map((s) => {
          const [x, y] = project(s.lon, s.lat);
          return <circle key={s.station} cx={x} cy={y} r={4} fill="none" stroke="rgba(255,255,255,0.35)" strokeDasharray="2 2"><title>{`${s.station}: no departures in view`}</title></circle>;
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
              onClick={() => onPick(r.station)}
              onMouseEnter={() => setHover(r.station)}
              onMouseLeave={() => setHover(null)}
              className="cursor-pointer"
              opacity={any && !on ? 0.3 : 1}
            >
              {rain > 0 && <circle cx={x} cy={y} r={rad + 4} fill="none" stroke={RAIN} strokeWidth={Math.min(2 + rain * 2, 8)} />}
              <circle cx={x} cy={y} r={rad} fill={shade(metricValue(r, metric), max)} stroke={on ? "#ffffff" : BOARD} strokeWidth={on ? 3 : 2} opacity={r.n < MIN_N ? 0.55 : 1} />
              <text
                x={left ? x - rad - 6 : x + rad + 6}
                y={y + 4}
                textAnchor={left ? "end" : "start"}
                fontSize={13}
                fontWeight={600}
                fill="#f6f0e1"
                stroke={BOARD}
                strokeWidth={3}
                paintOrder="stroke"
              >
                {shortName(r.station)}
              </text>
              <title>{`${r.station}: ${r.n} departures, ${METRIC_LABEL[metric]} ${metricValue(r, metric)}`}</title>
            </g>
          );
        })}
      </svg>

      <aside className="absolute bottom-0 left-0 w-52 rounded-lg border border-white/15 bg-deep/85 p-3 text-xs text-cream/90" aria-live="polite">
        {shown ? (
          <>
            <h3 className="text-sm font-bold text-white">{shortName(shown.station)}</h3>
            <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
              <dt className="text-cream/65">departures</dt><dd className="text-right font-semibold">{shown.n}</dd>
              <dt className="text-cream/65">median, mean</dt><dd className="text-right font-semibold">{shown.median_min}, {shown.mean_min} min</dd>
              <dt className="text-cream/65">90th pct</dt><dd className="text-right font-semibold">{shown.p90_min} min</dd>
              <dt className="text-cream/65">{lateMin}+ min late</dt><dd className="text-right font-semibold">{shown.late_pct}%</dd>
              <dt className="text-cream/65">cancelled</dt><dd className="text-right font-semibold">{shown.cancellations}</dd>
              <dt className="text-cream/65">rain</dt><dd className="text-right font-semibold">{shown.precip ?? "n/a"} mm/h</dd>
              <dt className="text-cream/65">wind</dt><dd className="text-right font-semibold">{shown.wind ?? "n/a"} km/h</dd>
              <dt className="text-cream/65">temperature</dt><dd className="text-right font-semibold">{shown.temp ?? "n/a"} °C</dd>
            </dl>
            <p className="mt-2 font-semibold">{shown.types.map(([t, n]) => `${t} ${n}`).join(", ")}</p>
          </>
        ) : (
          <ul className="flex flex-col gap-1 text-cream/80">
            <li>Size: departures.</li>
            <li>Fill: {METRIC_LABEL[metric]}, up to {max.toFixed(1)}.</li>
            <li><span style={{ color: RAIN }}>Blue ring</span>: rain.</li>
            <li>Hover for numbers, click to select.</li>
          </ul>
        )}
      </aside>
    </div>
  );
}
