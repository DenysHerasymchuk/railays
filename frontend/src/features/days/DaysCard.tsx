import { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { AXIS, GRID, MARGIN } from "../../components/charts/theme.ts";
import { ChartTooltip } from "../../components/charts/ChartTooltip.tsx";
import { statLines } from "../../components/charts/statLines.ts";
import { ChartCard } from "../../components/ui/ChartCard.tsx";
import { dayRows } from "../../lib/agg.ts";
import { applyFilters, toggleList } from "../../lib/filters.ts";
import { dayStory } from "../../lib/story.ts";
import type { DayRow } from "../../lib/types.ts";
import { PATHS } from "../../routes/paths.ts";
import { useData } from "../../state/data.tsx";

type LineKey = "median" | "mean" | "p90";

const LINES: { key: LineKey; label: string; field: keyof DayRow; color: string; dash?: string }[] = [
  { key: "median", label: "Median", field: "median_min", color: "var(--chart-delay)" },
  { key: "mean", label: "Mean", field: "mean_min", color: "var(--chart-rain)" },
  { key: "p90", label: "90th percentile", field: "p90_min", color: "var(--chart-delay)", dash: "5 4" },
];

export function DaysCard({ expanded = false }: { expanded?: boolean }) {
  const { deps, filters, setFilters } = useData();
  const lateMin = filters.lateMin;
  const [shown, setShown] = useState<Set<LineKey>>(new Set(["median", "mean", "p90"]));

  const data = useMemo(() => applyFilters(deps, filters, ["days"]), [deps, filters]);
  const rows = useMemo(() => dayRows(data, lateMin), [data, lateMin]);

  return (
    <ChartCard
      title="Delay over time"
      story={rows.length ? dayStory(rows) : undefined}
      controls={
        <ButtonGroup
          size="sm"
          aria-label="Lines to show"
          selectionMode="multiple"
          disallowEmptySelection
          selectedKeys={shown}
          onSelectionChange={(keys) => setShown(new Set([...keys] as LineKey[]))}
        >
          {LINES.map((line) => (
            <ButtonGroupItem key={line.key} id={line.key}>
              {line.label}
            </ButtonGroupItem>
          ))}
        </ButtonGroup>
      }
      matching={data.length}
      openTo={expanded ? undefined : PATHS.delays}
      expanded={expanded}
      table={{
        file: "by-day",
        head: ["Day", "Departures", "Median", "Mean", "90th pct", `${lateMin}+ min late %`],
        rows: rows.map((r) => [r.day, r.n, r.median_min, r.mean_min, r.p90_min, r.late_pct]),
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={MARGIN} onClick={(state) => typeof state?.activeLabel === "string" && setFilters((f) => toggleList(f, "days", state.activeLabel as string))}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="day" {...AXIS} tickFormatter={(day: string) => day.slice(5)} />
          <YAxis {...AXIS} width={58} domain={[0, "auto"]} tickFormatter={(v: number) => `${v} min`} />
          <Tooltip
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as DayRow | undefined;
              return row ? <ChartTooltip active={active} title={row.day} lines={statLines(row, lateMin)} /> : null;
            }}
          />
          <Legend verticalAlign="top" height={28} iconType="plainline" wrapperStyle={{ color: "var(--chart-axis)", fontSize: 12 }} />
          {LINES.filter((line) => shown.has(line.key)).map((line) => (
            <Line key={line.key} name={line.label} dataKey={line.field} stroke={line.color} strokeDasharray={line.dash} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
