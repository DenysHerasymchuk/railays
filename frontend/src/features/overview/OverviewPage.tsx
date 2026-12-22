import type { ComponentType } from "react";
import { Link } from "react-router";
import { Button } from "@/components/base/buttons/button";
import { KpiRow } from "../../components/ui/KpiRow.tsx";
import { WIDGETS, type WidgetId } from "../../lib/widgets.ts";
import { useWidgets } from "../../state/widgets.tsx";
import { DaysCard } from "../days/DaysCard.tsx";
import { DistributionCard } from "../distribution/DistributionCard.tsx";
import { HeatmapCard } from "../heatmap/HeatmapCard.tsx";
import { HoursCard } from "../hours/HoursCard.tsx";
import { MapCard } from "../map/MapCard.tsx";
import { TypesCard } from "../types/TypesCard.tsx";
import { WeatherCard } from "../weather/WeatherCard.tsx";

const CARDS: Record<WidgetId, ComponentType> = {
  map: MapCard,
  days: DaysCard,
  hours: HoursCard,
  types: TypesCard,
  weather: WeatherCard,
  distribution: DistributionCard,
  heatmap: HeatmapCard,
};

export function OverviewPage() {
  const { enabled, reset } = useWidgets();
  const shown = WIDGETS.filter((widget) => enabled.has(widget.id));

  return (
    <div className="flex flex-col gap-5">
      <KpiRow />
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-primary px-6 py-16 text-center ring-1 ring-secondary">
          <h2 className="text-md font-semibold text-primary">No cards on the Overview</h2>
          <p className="max-w-md text-sm text-tertiary">Switch cards on in the sidebar, or open a section from the list to see its chart in full.</p>
          <Button color="primary" size="md" onClick={reset}>
            Show all cards
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {shown.map((widget) => {
            const Card = CARDS[widget.id];
            return (
              <div key={widget.id} className={widget.wide ? "xl:col-span-2" : undefined}>
                <Card />
              </div>
            );
          })}
        </div>
      )}
      <Link to="/pipeline" className="text-sm text-tertiary underline-offset-2 hover:underline">
        How does the data get here?
      </Link>
    </div>
  );
}
