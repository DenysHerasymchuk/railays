export const PATHS = {
  overview: "/",
  delays: "/delays",
  timeOfDay: "/time-of-day",
  trainTypes: "/train-types",
  weather: "/weather",
  map: "/map",
  stations: "/stations",
  explorer: "/explorer",
} as const;

export const SECTION_PATHS: string[] = Object.values(PATHS);
