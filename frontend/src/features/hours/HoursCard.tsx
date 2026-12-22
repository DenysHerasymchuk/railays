import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, CURSOR, GRID, MARGIN } from "../../components/charts/theme.ts";
import { ChartTooltip } from "../../components/charts/ChartTooltip.tsx";
import { markOpacity, statLines } from "../../components/charts/statLines.ts";
import { ChartCard } from "../../components/ui/ChartCard.tsx";
import { Segmented } from "../../components/ui/Segmented.tsx";
import { hourRows } from "../../lib/agg.ts";
import { applyFilters } from "../../lib/filters.ts";
import { pad } from "../../lib/format.ts";
import { metricTitle, METRICS, metricUnit, metricValue } from "../../lib/metrics.ts";
import { hourStory, MIN_N } from "../../lib/story.ts";
import type { HourRow, Metric } from "../../lib/types.ts";
import { PATHS } from "../../routes/paths.ts";
import { useData } from "../../state/data.tsx";

export function HoursCard({ expanded = false }: { expanded?: boolean }) {
  const { deps, filters, pick } = useData();
  const lateMin = filters.lateMin;
  const [metric, setMetric] = useState<Metric>("p90");

  const data = useMemo(() => applyFilters(deps, filters, ["hours"]), [deps, filters]);
  const rows = useMemo(() => hourRows(data, lateMin), [data, lateMin]);
  const selected = filters.hours;

  return (
    <ChartCard
      title="Time of day"
      story={rows.length ? hourStory(rows) : undefined}
      controls={<Segmented label="Show" options={METRICS} value={metric} onChange={setMetric} />}
      matching={data.length}
      openTo={expanded ? undefined : PATHS.timeOfDay}
      expanded={expanded}
      table={{
        file: "by-hour",
        head: ["Hour (UTC)", "Departures", "Median", "Mean", "90th pct", `${lateMin}+ min late %`, "Cancelled"],
        rows: rows.map((r) => [r.hour_utc, r.n, r.median_min, r.mean_min, r.p90_min, r.late_pct, r.cancellations]),
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={MARGIN}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="hour_utc" {...AXIS} tickFormatter={(h: number) => String(h)} label={{ value: "Hour (UTC)", position: "insideBottom", offset: -2, fill: "var(--chart-axis)", fontSize: 12 }} height={36} />
          <YAxis {...AXIS} width={58} domain={[0, "auto"]} tickFormatter={(v: number) => `${v}${metricUnit(metric)}`} />
          <Tooltip
            cursor={CURSOR}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as HourRow | undefined;
              return row ? <ChartTooltip active={active} title={pad(row.hour_utc)} lines={statLines(row, lateMin)} /> : null;
            }}
          />
          <Bar dataKey={(row: HourRow) => metricValue(row, metric)} name={metricTitle(metric, lateMin)} radius={[4, 4, 0, 0]} minPointSize={3} cursor="pointer" onClick={(_: unknown, i: number) => pick("hour", String(rows[i].hour_utc))}>
            {rows.map((row) => (
              <Cell key={row.hour_utc} fill="var(--chart-delay)" fillOpacity={markOpacity(selected.includes(row.hour_utc), selected.length > 0, row.n < MIN_N)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
