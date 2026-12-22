// Shapes the page works with. Delays are in minutes.
// The API sends one row per departure (Dep); everything else is computed in the browser by agg.ts.

export type Dep = {
  station: string;
  lat: number | null;
  lon: number | null;
  vehicle_type: string;
  time_utc: string; // "YYYY-MM-DD HH:MM"
  delay_min: number;
  canceled: boolean;
  occupancy: string | null;
  precip: number | null;
  wind: number | null;
  temp: number | null;
};

/** `late_pct` is the share of departures at or above the chosen "late" threshold. */
export type Stats = { n: number; mean_min: number; median_min: number; p90_min: number; late_pct: number };

export type HourRow = Stats & { hour_utc: number; cancellations: number };
export type DayRow = Stats & { day: string };
export type TypeRow = Stats & { vehicle_type: string };
export type DistBin = { from_min: number; count: number };

/** One station and hour with an x value (rain, wind or temperature) and the mean delay behind it. */
export type RainPoint = { x: number; delay_min: number; n: number; station: string; hour: number };

/** One cell of the heatmap: any two dimensions crossed. */
export type HeatCell = { row: string; col: string; avg_delay_min: number; n: number };

/** One station on the map: its delay statistics plus the mean weather of the hours in view. */
export type StationRow = Stats & {
  station: string;
  lat: number;
  lon: number;
  precip: number | null;
  wind: number | null;
  temp: number | null;
  cancellations: number;
  types: [string, number][];
};

export type Summary = Stats & {
  p95_min: number;
  max_min: number;
  on_time_pct: number;
  cancel_pct: number;
  stations: number;
  days: number;
  first_scheduled_utc: string;
  last_scheduled_utc: string;
};

export type Story = { headline: string; body: string };

/** One loaded endpoint: either its data or the reason it failed. */
export type Part<T> = { data: T; error?: undefined } | { error: string; data?: undefined };

// ---------- filters and chart controls ----------

/** The filters every chart obeys. An empty list means "no restriction". */
export type Filters = {
  days: string[];
  stations: string[];
  types: string[];
  hours: number[];
  weather: "all" | "dry" | "wet";
  lateMin: number;
};

export type Dim = "station" | "type" | "hour";
export type Metric = "p90" | "median" | "mean" | "late";
export type XVar = "precip" | "wind" | "temp";
