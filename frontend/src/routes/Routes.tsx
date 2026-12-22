import { Navigate, Route, Routes } from "react-router";
import { AppShell } from "../app/AppShell.tsx";
import { DaysCard } from "../features/days/DaysCard.tsx";
import { DistributionCard } from "../features/distribution/DistributionCard.tsx";
import { ExplorerCard } from "../features/explorer/ExplorerCard.tsx";
import { HeatmapCard } from "../features/heatmap/HeatmapCard.tsx";
import { HoursCard } from "../features/hours/HoursCard.tsx";
import { MapCard } from "../features/map/MapCard.tsx";
import { OverviewPage } from "../features/overview/OverviewPage.tsx";
import { PipelinePage } from "../features/pipeline/PipelinePage.tsx";
import { TypesCard } from "../features/types/TypesCard.tsx";
import { WeatherCard } from "../features/weather/WeatherCard.tsx";
import { PATHS } from "./paths.ts";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path={PATHS.overview} element={<OverviewPage />} />
        <Route path={PATHS.delays} element={<div className="grid gap-4 lg:h-full lg:grid-cols-2"><DaysCard expanded /><DistributionCard expanded /></div>} />
        <Route path={PATHS.timeOfDay} element={<div className="lg:h-full"><HoursCard expanded /></div>} />
        <Route path={PATHS.trainTypes} element={<div className="lg:h-full"><TypesCard expanded /></div>} />
        <Route path={PATHS.weather} element={<div className="lg:h-full"><WeatherCard expanded /></div>} />
        <Route path={PATHS.map} element={<div className="lg:h-full"><MapCard expanded /></div>} />
        <Route path={PATHS.stations} element={<div className="lg:h-full"><HeatmapCard expanded /></div>} />
        <Route path={PATHS.explorer} element={<div className="lg:h-full"><ExplorerCard /></div>} />
        <Route path={PATHS.pipeline} element={<PipelinePage />} />
        <Route path="*" element={<Navigate to={PATHS.overview} replace />} />
      </Route>
    </Routes>
  );
}
