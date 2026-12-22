import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, CURSOR, GRID, MARGIN } from "../../components/charts/theme.ts";
import { ChartTooltip } from "../../components/charts/ChartTooltip.tsx";
import { ChartCard } from "../../components/ui/ChartCard.tsx";
import { Segmented } from "../../components/ui/Segmented.tsx";
import { explore, type ExploreDim, type Measure } from "../../lib/agg.ts";
import { EXPLORE_DIMS, MEASURES } from "../../lib/options.ts";
import { useData } from "../../state/data.tsx";

export function ExplorerCard({ expanded = true }: { expanded?: boolean }) {
  const { inView, filters } = useData();
  const [dim, setDim] = useState<ExploreDim>("hour");
  const [measure, setMeasure] = useState<Measure>("mean");

  const rows = useMemo(() => explore(inView, dim, measure, filters.lateMin), [inView, dim, measure, filters.lateMin]);
  const dimLabel = EXPLORE_DIMS.find(([d]) => d === dim)![1];
  const measureLabel = MEASURES.find(([m]) => m === measure)![1];

  return (
    <ChartCard
      title="Explorer"
      story={{ headline: `${measureLabel[0].toUpperCase()}${measureLabel.slice(1)} by ${dimLabel}, for the departures in view.`, body: "Change the grouping or the measure to see a different cut of the same departures." }}
      controls={
        <>
          <Segmented label="Group by" options={EXPLORE_DIMS} value={dim} onChange={setDim} />
          <Segmented label="Measure" options={MEASURES} value={measure} onChange={setMeasure} />
        </>
      }
      matching={inView.length}
      expanded={expanded}
      table={{ file: `${measure}-by-${dim}`, head: [dimLabel, measureLabel, "Departures"], rows: rows.map((r) => [r.key, r.value, r.n]) }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={MARGIN}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="key" {...AXIS} interval="preserveStartEnd" />
          <YAxis {...AXIS} width={58} domain={[0, "auto"]} />
          <Tooltip cursor={CURSOR} content={({ active, payload }) => {
            const row = payload?.[0]?.payload as (typeof rows)[number] | undefined;
            return row ? <ChartTooltip active={active} title={row.key} lines={[`${measureLabel}: ${row.value}`, `${row.n} departures`]} /> : null;
          }} />
          <Bar dataKey="value" fill="var(--chart-delay)" radius={[4, 4, 0, 0]} minPointSize={3} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
