import { KpiRow } from "../../components/ui/KpiRow.tsx";
import { DaysCard } from "../days/DaysCard.tsx";
import { DistributionCard } from "../distribution/DistributionCard.tsx";
import { HoursCard } from "../hours/HoursCard.tsx";
import { MapCard } from "../map/MapCard.tsx";
import { TypesCard } from "../types/TypesCard.tsx";
import { WeatherCard } from "../weather/WeatherCard.tsx";

export function OverviewPage() {
  return (
    <div className="flex flex-col gap-4 lg:h-full">
      <KpiRow />
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-3 lg:grid-rows-2">
        <MapCard />
        <DaysCard />
        <HoursCard />
        <TypesCard />
        <WeatherCard />
        <DistributionCard />
      </div>
    </div>
  );
}
