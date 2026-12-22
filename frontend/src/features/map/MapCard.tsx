import { useMemo, useState } from "react";
import { ChartCard } from "../../components/ui/ChartCard.tsx";
import { Segmented } from "../../components/ui/Segmented.tsx";
import { stationRows } from "../../lib/agg.ts";
import { applyFilters } from "../../lib/filters.ts";
import { METRICS } from "../../lib/metrics.ts";
import { mapStory } from "../../lib/story.ts";
import type { Metric } from "../../lib/types.ts";
import { PATHS } from "../../routes/paths.ts";
import { useData } from "../../state/data.tsx";
import { BelgiumMap } from "./BelgiumMap.tsx";

export function MapCard({ expanded = false }: { expanded?: boolean }) {
  const { deps, filters, pick } = useData();
  const lateMin = filters.lateMin;
  const [metric, setMetric] = useState<Metric>("mean");

  const data = useMemo(() => applyFilters(deps, filters, ["stations"]), [deps, filters]);
  const rows = useMemo(() => stationRows(data, lateMin), [data, lateMin]);
  const allStations = useMemo(
    () => [...new Map(deps.filter((d) => d.lat !== null && d.lon !== null).map((d) => [d.station, { station: d.station, lat: d.lat!, lon: d.lon! }])).values()],
    [deps]
  );

  return (
    <ChartCard
      title="Map of Belgium"
      story={rows.length ? mapStory(rows) : undefined}
      controls={<Segmented label="Fill" options={METRICS} value={metric} onChange={setMetric} />}
      matching={rows.length}
      openTo={expanded ? undefined : PATHS.map}
      expanded={expanded}

      table={{
        file: "stations",
        head: ["Station", "Departures", "Median", "Mean", "90th pct", `${lateMin}+ min late %`, "Cancelled", "Rain (mm/h)", "Wind (km/h)", "Temp (°C)"],
        rows: rows.map((r) => [r.station, r.n, r.median_min, r.mean_min, r.p90_min, r.late_pct, r.cancellations, r.precip ?? "", r.wind ?? "", r.temp ?? ""]),
      }}
    >
      <BelgiumMap rows={rows} all={allStations} metric={metric} lateMin={lateMin} selected={filters.stations} onPick={(station) => pick("station", station)} compact={!expanded} />
    </ChartCard>
  );
}
