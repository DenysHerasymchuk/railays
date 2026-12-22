import { useMemo, useState } from "react";
import { Area, Bar, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, CURSOR, GRID, MARGIN } from "../../components/charts/theme.ts";
import { ChartTooltip } from "../../components/charts/ChartTooltip.tsx";
import { ChartCard } from "../../components/ui/ChartCard.tsx";
import { Segmented } from "../../components/ui/Segmented.tsx";
import { binStart, histogram } from "../../lib/agg.ts";
import { distStory } from "../../lib/story.ts";
import { PATHS } from "../../routes/paths.ts";
import { useData } from "../../state/data.tsx";

const BINS = [[1, "1 min"], [2, "2 min"], [5, "5 min"]] as const;
const SCALES = [["linear", "Linear"], ["log", "Log"]] as const;

export function DistributionCard({ expanded = false }: { expanded?: boolean }) {
  const { deps, inView, summaryView, filtered } = useData();
  const [bin, setBin] = useState<number>(1);
  const [scale, setScale] = useState<"linear" | "log">("linear");

  const bins = useMemo(() => histogram(inView, bin), [inView, bin]);
  const allBins = useMemo(() => histogram(deps, bin), [deps, bin]);
  const rows = useMemo(() => bins.map((b, i) => ({ ...b, all: filtered ? allBins[i]?.count : undefined })), [bins, allBins, filtered]);

  const biggest = rows[0]?.count ?? 0;
  const rest = Math.max(...rows.slice(1).map((r) => r.count), 1);
  const cut = scale === "linear" && biggest > rest * 1.5;

  return (
    <ChartCard
      title="Distribution"
      story={summaryView ? distStory(summaryView) : undefined}
      controls={
        <>
          {expanded && (
            <>
              <Segmented label="Bin width" options={BINS} value={bin} onChange={setBin} />
              <Segmented label="Y axis" options={SCALES} value={scale} onChange={setScale} />
              <span className="text-xs text-tertiary">Dashed line: median</span>
            </>
          )}
          {cut && <span className="text-xs text-tertiary">First bar cut at {Math.ceil(rest * 1.25)} (really {biggest.toLocaleString("en")})</span>}
        </>
      }
      matching={inView.length}
      openTo={expanded ? undefined : PATHS.delays}
      expanded={expanded}
      table={{ file: "distribution", head: ["From (min)", "Departures"], rows: bins.map((b) => [b.from_min, b.count]) }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={MARGIN}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="from_min" {...AXIS} tickFormatter={(v: number) => `${v}`} label={{ value: "Minutes late", position: "insideBottom", offset: -2, fill: "var(--chart-axis)", fontSize: 12 }} height={36} />
          <YAxis {...AXIS} width={44} scale={scale === "log" ? "symlog" : "linear"} domain={[0, cut ? Math.ceil(rest * 1.25) : "auto"]} allowDataOverflow />
          <Tooltip
            cursor={CURSOR}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as (typeof rows)[number] | undefined;
              return row ? <ChartTooltip active={active} title={row.from_min + bin >= 30 ? `${row.from_min} min or more` : `${row.from_min} to ${row.from_min + bin} min`} lines={[`${row.count} departures`]} /> : null;
            }}
          />
          {filtered && <Area dataKey="all" type="stepAfter" stroke="none" fill="var(--chart-mark-dim)" isAnimationActive={false} />}
          <Bar dataKey="count" fill="var(--chart-delay)" radius={[3, 3, 0, 0]} minPointSize={2} />
          {summaryView && <ReferenceLine x={binStart(summaryView.median_min, bin)} stroke="var(--chart-rain)" strokeDasharray="4 3" />}
        </ComposedChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
