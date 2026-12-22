import { Clock, CloudRaining01, Dataflow03, Home01, LineChartUp01, Map01, MarkerPin01, Sliders04, Train } from "@untitledui/icons";
import type { NavItemType } from "@/components/application/app-navigation/config";
import { PATHS } from "../routes/paths.ts";

export const SECTIONS = [
  { path: PATHS.overview, label: "Overview", icon: Home01, description: "The headline numbers and every chart, for the departures in view." },
  { path: PATHS.delays, label: "Delays", icon: LineChartUp01, description: "How late trains run, day by day and minute by minute." },
  { path: PATHS.timeOfDay, label: "Time of day", icon: Clock, description: "Which hours of the day run late." },
  { path: PATHS.trainTypes, label: "Train types", icon: Train, description: "Intercity, local and the rest compared." },
  { path: PATHS.weather, label: "Weather", icon: CloudRaining01, description: "Does rain, wind or cold change the delay?" },
  { path: PATHS.map, label: "Map", icon: Map01, description: "Every station on a map of Belgium." },
  { path: PATHS.stations, label: "Stations", icon: MarkerPin01, description: "Stations, hours and train types crossed in one grid." },
  { path: PATHS.explorer, label: "Explorer", icon: Sliders04, description: "Pick a grouping and a measure and draw your own chart." },
  { path: PATHS.pipeline, label: "Pipeline", icon: Dataflow03, description: "How the data gets from the APIs to this page." },
] as const;

export const navItems = (search: string): NavItemType[] =>
  SECTIONS.map(({ path, label, icon }) => ({ label, icon, href: `${path}${search}` }));

export const sectionFor = (pathname: string) => SECTIONS.find((section) => section.path === pathname) ?? SECTIONS[0];
