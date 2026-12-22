import { Badge } from "./Badge.tsx";
import { useData } from "../../state/data.tsx";
import { Skeleton } from "./Skeleton.tsx";

type Kpi = { label: string; delta: boolean; value: string; all: number; now: number; unit: string; higherIsWorse: boolean };

function Delta({ kpi }: { kpi: Kpi }) {
  const diff = Math.round((kpi.now - kpi.all) * 10) / 10;
  if (diff === 0) return <Badge tone="neutral">same as all</Badge>;
  const worse = kpi.higherIsWorse ? diff > 0 : diff < 0;
  return (
    <Badge tone={worse ? "bad" : "good"}>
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
  if (!all) return null;

  const kpis: Kpi[] = [
    { label: "Departures", delta: false, value: (now?.n ?? 0).toLocaleString("en"), now: now?.n ?? 0, all: all.n, unit: "", higherIsWorse: false },
    { label: "Median delay", delta: true, value: now ? `${now.median_min} min` : "n/a", now: now?.median_min ?? 0, all: all.median_min, unit: " min", higherIsWorse: true },
    { label: "90th percentile", delta: true, value: now ? `${now.p90_min} min` : "n/a", now: now?.p90_min ?? 0, all: all.p90_min, unit: " min", higherIsWorse: true },
    { label: `${filters.lateMin}+ min late`, delta: true, value: now ? `${now.late_pct}%` : "n/a", now: now?.late_pct ?? 0, all: all.late_pct, unit: " pts", higherIsWorse: true },
    { label: "Cancelled", delta: true, value: now ? `${now.cancel_pct}%` : "n/a", now: now?.cancel_pct ?? 0, all: all.cancel_pct, unit: " pts", higherIsWorse: true },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {kpis.map((kpi) => (
        <div key={kpi.label} className="flex flex-col gap-1 rounded-xl bg-primary p-3 shadow-xs ring-1 ring-secondary">
          <span className="text-sm font-medium text-tertiary">{kpi.label}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold tracking-tight text-primary">{kpi.value}</span>
            {filtered && now && kpi.delta && <Delta kpi={kpi} />}
          </div>
        </div>
      ))}
    </div>
  );
}
