export const WIDGETS = [
  { id: "map", title: "Map of Belgium", description: "Delay at every station", wide: true },
  { id: "days", title: "Delay over time", description: "Median, mean and 90th percentile per day", wide: true },
  { id: "hours", title: "Time of day", description: "Which hours run late", wide: false },
  { id: "types", title: "Train types", description: "IC, S, L and the rest", wide: false },
  { id: "weather", title: "Weather", description: "Delay against rain, wind or temperature", wide: false },
  { id: "distribution", title: "Distribution", description: "How many minutes late, departure by departure", wide: false },
  { id: "heatmap", title: "Heatmap", description: "Two dimensions crossed", wide: true },
] as const;

export type WidgetId = (typeof WIDGETS)[number]["id"];

export const DEFAULT_WIDGETS: WidgetId[] = WIDGETS.map((widget) => widget.id);

const KNOWN = new Set<string>(DEFAULT_WIDGETS);

export function parseWidgets(raw: string | null): WidgetId[] {
  if (raw === null) return DEFAULT_WIDGETS;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_WIDGETS;
    return DEFAULT_WIDGETS.filter((id) => parsed.includes(id) && KNOWN.has(id));
  } catch {
    return DEFAULT_WIDGETS;
  }
}
