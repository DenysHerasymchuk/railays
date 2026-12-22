import { useMemo, useState } from "react";
import { CartesianGrid, Cell, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { AXIS, MARGIN } from "../../components/charts/theme.ts";
import { ChartTooltip } from "../../components/charts/ChartTooltip.tsx";
import { markOpacity } from "../../components/charts/statLines.ts";
import { ChartCard } from "../../components/ui/ChartCard.tsx";
import { Segmented } from "../../components/ui/Segmented.tsx";
import { rainPoints } from "../../lib/agg.ts";
import { applyFilters } from "../../lib/filters.ts";
import { pad } from "../../lib/format.ts";
import { trendLine } from "../../lib/stats.ts";
import { rainStory } from "../../lib/story.ts";
import type { RainPoint, XVar } from "../../lib/types.ts";
import { PATHS } from "../../routes/paths.ts";
import { useData } from "../../state/data.tsx";

const X_CHOICES = [["precip", "Rain"], ["wind", "Wind"], ["temp", "Temperature"]] as const;
const X_LABEL: Record<XVar, string> = { precip: "Rain (mm/h)", wind: "Wind speed (km/h)", temp: "Temperature (°C)" };

export function WeatherCard({ expanded = false }: { expanded?: boolean }) {
  const { deps, filters, setFilters } = useData();
  const [xvar, setXvar] = useState<XVar>("precip");

  const data = useMemo(() => applyFilters(deps, filters, ["stations", "hours"]), [deps, filters]);
  const points = useMemo(() => rainPoints(data, xvar), [data, xvar]);
  const trend = useMemo(() => trendLine(points), [points]);
  const anySelected = filters.stations.length + filters.hours.length > 0;

  return (
    <ChartCard
      title="Weather"
      story={points.length ? rainStory(points, xvar) : undefined}
      controls={<Segmented label="Weather value" options={X_CHOICES} value={xvar} onChange={setXvar} />}
      matching={points.length}
      openTo={expanded ? undefined : PATHS.weather}
      expanded={expanded}
      table={{
        file: "weather",
        head: ["Station", "Hour", X_LABEL[xvar], "Mean delay (min)", "Departures"],
        rows: points.map((p) => [p.station, pad(p.hour), p.x, p.delay_min, p.n]),
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={MARGIN}>
          <CartesianGrid stroke="var(--chart-grid)" />
          <XAxis type="number" dataKey="x" {...AXIS} label={{ value: X_LABEL[xvar], position: "insideBottom", offset: -2, fill: "var(--chart-axis)", fontSize: 12 }} height={36} />
          <YAxis type="number" dataKey="delay_min" {...AXIS} width={58} domain={[0, "auto"]} tickFormatter={(v: number) => `${v} min`} />
          <ZAxis dataKey="n" range={[28, 240]} />
          <Tooltip
            cursor={{ strokeDasharray: "3 3", stroke: "var(--chart-grid)" }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as RainPoint | undefined;
              return p && p.station ? <ChartTooltip active={active} title={`${p.station}, ${pad(p.hour)}`} lines={[`${X_LABEL[xvar]}: ${p.x}`, `mean delay ${p.delay_min} min`, `${p.n} departures`]} /> : null;
            }}
          />
          <Scatter
            data={points}
            fill="var(--chart-rain)"
            cursor="pointer"
            onClick={(_: unknown, i: number) => {
              const { station, hour } = points[i];
              setFilters((f) => ({ ...f, stations: [station], hours: [hour] }));
            }}
          >
            {points.map((p, i) => (
              <Cell key={i} fillOpacity={markOpacity(filters.stations.includes(p.station) && filters.hours.includes(p.hour), anySelected, false) * 0.75} />
            ))}
          </Scatter>
          {trend && <Scatter data={trend} line={{ stroke: "var(--chart-delay)", strokeWidth: 2.5 }} shape={() => <g />} legendType="none" isAnimationActive={false} />}
        </ScatterChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
