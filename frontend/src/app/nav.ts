import { PATHS } from "../routes/paths.ts";

export const SECTIONS = [
  { path: PATHS.overview, label: "Summary", title: "Overview", description: "The headline numbers and every chart, for the departures in view." },
  { path: PATHS.delays, label: "Delays", title: "Delays", description: "How late trains run, day by day and minute by minute." },
  { path: PATHS.timeOfDay, label: "Time of day", title: "Time of day", description: "Which hours of the day run late." },
  { path: PATHS.trainTypes, label: "Train types", title: "Train types", description: "Intercity, local and the rest compared." },
  { path: PATHS.weather, label: "Weather", title: "Weather", description: "Does rain, wind or cold change the delay?" },
  { path: PATHS.map, label: "Map", title: "Map", description: "Every station on a map of Belgium." },
  { path: PATHS.stations, label: "Stations", title: "Stations", description: "Stations, hours and train types crossed in one grid." },
  { path: PATHS.explorer, label: "Explorer", title: "Explorer", description: "Pick a grouping and a measure and draw your own chart." },
] as const;

export const sectionFor = (pathname: string) => SECTIONS.find((section) => section.path === pathname) ?? SECTIONS[0];
