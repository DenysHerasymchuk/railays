import { Badge } from "@/components/base/badges/badges";
import { useData } from "../../state/data.tsx";
import { Skeleton } from "./Skeleton.tsx";

type Kpi = { label: string; value: string; all: number; now: number; unit: string; higherIsWorse: boolean };

function Delta({ kpi }: { kpi: Kpi }) {
  const diff = Math.round((kpi.now - kpi.all) * 10) / 10;
  if (diff === 0) return <Badge color="gray" size="sm" type="pill-color">same as all</Badge>;
  const worse = kpi.higherIsWorse ? diff > 0 : diff < 0;
  return (
    <Badge color={worse ? "error" : "success"} size="sm" type="pill-color">
      {diff > 0 ? "+" : ""}
      {diff.toLocaleString("en")}
      {kpi.unit} vs all
    </Badge>
  );
}

export function KpiRow() {
  const { summaryView: now, summaryAll: all, filtered, filters, status } = useData();

  if (status === "loading") {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }
  if (!now || !all) return null;

  const kpis: Kpi[] = [
    { label: "Departures", value: now.n.toLocaleString("en"), now: now.n, all: all.n, unit: "", higherIsWorse: false },
    { label: "Median delay", value: `${now.median_min} min`, now: now.median_min, all: all.median_min, unit: " min", higherIsWorse: true },
    { label: "90th percentile", value: `${now.p90_min} min`, now: now.p90_min, all: all.p90_min, unit: " min", higherIsWorse: true },
    { label: `${filters.lateMin}+ min late`, value: `${now.late_pct}%`, now: now.late_pct, all: all.late_pct, unit: " pts", higherIsWorse: true },
    { label: "Cancelled", value: `${now.cancel_pct}%`, now: now.cancel_pct, all: all.cancel_pct, unit: " pts", higherIsWorse: true },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {kpis.map((kpi) => (
        <div key={kpi.label} className="flex flex-col gap-1 rounded-xl bg-primary p-3 shadow-xs ring-1 ring-secondary">
          <span className="text-sm font-medium text-tertiary">{kpi.label}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold tracking-tight text-primary">{kpi.value}</span>
            {filtered && kpi.label !== "Departures" && <Delta kpi={kpi} />}
          </div>
        </div>
      ))}
    </div>
  );
}
