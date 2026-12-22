import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, CURSOR, GRID, MARGIN } from "../../components/charts/theme.ts";
import { ChartTooltip } from "../../components/charts/ChartTooltip.tsx";
import { markOpacity, statLines } from "../../components/charts/statLines.ts";
import { ChartCard } from "../../components/ui/ChartCard.tsx";
import { Segmented } from "../../components/ui/Segmented.tsx";
import { typeRows } from "../../lib/agg.ts";
import { applyFilters } from "../../lib/filters.ts";
import { metricTitle, METRICS, metricUnit, metricValue } from "../../lib/metrics.ts";
import { MIN_N, typeStory } from "../../lib/story.ts";
import type { Metric, TypeRow } from "../../lib/types.ts";
import { PATHS } from "../../routes/paths.ts";
import { useData } from "../../state/data.tsx";

export function TypesCard({ expanded = false }: { expanded?: boolean }) {
  const { deps, filters, pick } = useData();
  const lateMin = filters.lateMin;
  const [metric, setMetric] = useState<Metric>("p90");

  const data = useMemo(() => applyFilters(deps, filters, ["types"]), [deps, filters]);
  const rows = useMemo(() => [...typeRows(data, lateMin)].sort((a, b) => Number(b.n >= MIN_N) - Number(a.n >= MIN_N) || metricValue(b, metric) - metricValue(a, metric)), [data, lateMin, metric]);
  const selected = filters.types;

  return (
    <ChartCard
      title="Train types"
      story={rows.length ? typeStory(rows, lateMin) : undefined}
      controls={<Segmented label="Show" options={METRICS} value={metric} onChange={setMetric} />}
      matching={data.length}
      openTo={expanded ? undefined : PATHS.trainTypes}
      expanded={expanded}
      table={{
        file: "by-type",
        head: ["Type", "Departures", "Median", "Mean", "90th pct", `${lateMin}+ min late %`],
        rows: rows.map((r) => [r.vehicle_type, r.n, r.median_min, r.mean_min, r.p90_min, r.late_pct]),
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={MARGIN}>
          <CartesianGrid {...GRID} horizontal={false} vertical />
          <XAxis type="number" domain={[0, Math.ceil(Math.max(...rows.filter((r) => r.n >= MIN_N).map((r) => metricValue(r, metric)), 1) * 1.15 * 2) / 2]} allowDataOverflow {...AXIS} tickFormatter={(v: number) => `${v}${metricUnit(metric)}`} />
          <YAxis type="category" dataKey="vehicle_type" {...AXIS} width={64} />
          <Tooltip
            cursor={CURSOR}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as TypeRow | undefined;
              return row ? <ChartTooltip active={active} title={row.vehicle_type} lines={statLines(row, lateMin)} /> : null;
            }}
          />
          <Bar dataKey={(row: TypeRow) => metricValue(row, metric)} name={metricTitle(metric, lateMin)} radius={[0, 4, 4, 0]} minPointSize={3} cursor="pointer" onClick={(_: unknown, i: number) => pick("type", rows[i].vehicle_type)}>
            {rows.map((row) => (
              <Cell key={row.vehicle_type} fill="var(--chart-delay)" fillOpacity={markOpacity(selected.includes(row.vehicle_type), selected.length > 0, row.n < MIN_N)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
