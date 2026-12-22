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
        <Route path={PATHS.delays} element={<div className="flex flex-col gap-5"><DaysCard expanded /><DistributionCard expanded /></div>} />
        <Route path={PATHS.timeOfDay} element={<HoursCard expanded />} />
        <Route path={PATHS.trainTypes} element={<TypesCard expanded />} />
        <Route path={PATHS.weather} element={<WeatherCard expanded />} />
        <Route path={PATHS.map} element={<MapCard expanded />} />
        <Route path={PATHS.stations} element={<HeatmapCard expanded />} />
        <Route path={PATHS.explorer} element={<ExplorerCard />} />
        <Route path={PATHS.pipeline} element={<PipelinePage />} />
        <Route path="*" element={<Navigate to={PATHS.overview} replace />} />
      </Route>
    </Routes>
  );
}
