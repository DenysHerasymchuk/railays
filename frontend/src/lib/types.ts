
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

export type Stats = { n: number; mean_min: number; median_min: number; p90_min: number; late_pct: number };

export type HourRow = Stats & { hour_utc: number; cancellations: number };
export type DayRow = Stats & { day: string };
export type TypeRow = Stats & { vehicle_type: string };
export type DistBin = { from_min: number; count: number };

export type RainPoint = { x: number; delay_min: number; n: number; station: string; hour: number };

export type HeatCell = { row: string; col: string; avg_delay_min: number; n: number };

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

export type Part<T> = { data: T; error?: undefined } | { error: string; data?: undefined };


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
