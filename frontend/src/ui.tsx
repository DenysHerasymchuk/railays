import type { ReactNode } from "react";
import { isActive, toggleList, type ListKey } from "./filters.ts";
import type { Filters } from "./types.ts";

const CONTROL = "rounded-md border border-white/20 bg-black/20 px-2 py-1 text-sm font-medium text-cream";

/** A row of mutually exclusive buttons, for per-chart settings. */
export function Seg<T extends string | number>({ label, options, value, onChange }: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center gap-2 text-sm text-cream/85">
      <span className="font-semibold">{label}</span>
      <div className="flex overflow-hidden rounded-md border border-white/20" role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button
            key={String(v)}
            onClick={() => onChange(v)}
            aria-pressed={v === value}
            className={`cursor-pointer px-2.5 py-1 font-medium transition-colors ${v === value ? "bg-tan text-deep" : "hover:bg-white/10"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A checkbox on/off for one thing a chart can show. */
export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-cream/85">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-tan" />
      {label}
    </label>
  );
}

export function Select<T extends string | number>({ label, options, value, onChange }: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-semibold text-cream/85">
      {label}
      <select
        value={String(value)}
        onChange={(e) => onChange(options.find(([v]) => String(v) === e.target.value)![0])}
        className={`${CONTROL} cursor-pointer`}
      >
        {options.map(([v, text]) => (
          <option key={String(v)} value={String(v)} className="bg-deep">{text}</option>
        ))}
      </select>
    </label>
  );
}

/** A dropdown of checkboxes. `name` makes the browser close the other menus when this one opens. */
function Menu({ label, options, selected, onToggle }: {
  label: string;
  options: [string, string][];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <details name="filters" className="relative">
      <summary className={`${CONTROL} cursor-pointer list-none ${selected.length ? "border-tan text-tan" : ""}`}>
        {label}{selected.length ? ` (${selected.length})` : ""}
      </summary>
      <div className="absolute left-0 top-full z-30 mt-1 max-h-72 min-w-48 overflow-auto rounded-md border border-white/20 bg-deep p-2 shadow-xl">
        {options.map(([value, text]) => (
          <label key={value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-white/10">
            <input type="checkbox" checked={selected.includes(value)} onChange={() => onToggle(value)} className="accent-tan" />
            {text}
          </label>
        ))}
      </div>
    </details>
  );
}

export type FilterOptions = { days: string[]; stations: string[]; types: string[]; hours: number[] };

type FilterBarProps = {
  filters: Filters;
  options: FilterOptions;
  inView: number;
  total: number;
  onChange: (f: Filters) => void;
  onClear: () => void;
};

const pad = (h: number): string => `${String(h).padStart(2, "0")}:00`;

/** The bar pinned above the deck. Every chart obeys it, and a click on a chart edits it. */
export function FilterBar({ filters, options, inView, total, onChange, onClear }: FilterBarProps) {
  const set = (key: ListKey, v: string) => onChange(toggleList(filters, key, key === "hours" ? Number(v) : v));
  const lo = filters.hours.length ? Math.min(...filters.hours) : "";
  const hi = filters.hours.length ? Math.max(...filters.hours) : "";
  const range = (from: number | "", to: number | "") => {
    const a = from === "" ? options.hours[0] : from;
    const b = to === "" ? options.hours[options.hours.length - 1] : to;
    onChange({ ...filters, hours: from === "" && to === "" ? [] : options.hours.filter((h) => h >= a && h <= b) });
  };
  const hourOptions: [number | "", string][] = [["", "any"], ...options.hours.map((h): [number, string] => [h, pad(h)])];

  const chips: { text: string; remove: () => void }[] = [
    ...filters.days.map((d) => ({ text: d, remove: () => set("days", d) })),
    ...filters.stations.map((s) => ({ text: s, remove: () => set("stations", s) })),
    ...filters.types.map((t) => ({ text: t, remove: () => set("types", t) })),
    ...filters.hours.map((h) => ({ text: pad(h), remove: () => set("hours", String(h)) })),
    ...(filters.weather !== "all" ? [{ text: `${filters.weather} hours`, remove: () => onChange({ ...filters, weather: "all" }) }] : []),
  ];

  return (
    <header className="fixed inset-x-0 top-0 z-20 border-b border-white/10 bg-deep/90 px-4 py-2 backdrop-blur md:px-8">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Menu label="Day" options={options.days.map((d) => [d, d])} selected={filters.days} onToggle={(v) => set("days", v)} />
        <Menu label="Station" options={options.stations.map((s) => [s, s])} selected={filters.stations} onToggle={(v) => set("stations", v)} />
        <Menu label="Train type" options={options.types.map((t) => [t, t])} selected={filters.types} onToggle={(v) => set("types", v)} />
        <Select label="From" options={hourOptions} value={lo} onChange={(v) => range(v, hi)} />
        <Select label="To" options={hourOptions} value={hi} onChange={(v) => range(lo, v)} />
        <Select label="Weather" value={filters.weather} onChange={(v) => onChange({ ...filters, weather: v })}
          options={[["all", "all hours"], ["dry", "dry hours"], ["wet", "rainy hours"]]} />
        <Select label="Late means" value={filters.lateMin} onChange={(v) => onChange({ ...filters, lateMin: v })}
          options={[[1, "1+ min"], [3, "3+ min"], [5, "5+ min"]]} />
        <span className="ml-auto text-sm font-semibold text-cream/90" aria-live="polite">
          {inView} of {total} departures
        </span>
        {isActive(filters) && (
          <button onClick={onClear} className="cursor-pointer rounded-md bg-tan px-2.5 py-1 text-sm font-bold text-deep">Clear all</button>
        )}
      </div>
      {chips.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {chips.map((c) => (
            <li key={c.text}>
              <button onClick={c.remove} aria-label={`Remove ${c.text}`} className="cursor-pointer rounded-full border border-tan/60 px-2.5 py-0.5 text-xs font-semibold text-tan hover:bg-tan/15">
                {c.text} ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}

/** The numbers behind a chart as a plain table, with a CSV download. */
export function DataTable({ head, rows, file }: { head: string[]; rows: (string | number)[][]; file: string }) {
  const download = () => {
    const quote = (c: string | number) => `"${String(c).replaceAll('"', '""')}"`;
    const csv = [head, ...rows].map((r) => r.map(quote).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${file}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <details className="mt-2 text-sm text-cream/85">
      <summary className="cursor-pointer font-semibold text-tan">Show the numbers</summary>
      <div className="mt-2 flex justify-end">
        <button onClick={download} className="cursor-pointer rounded-md border border-white/20 px-2 py-1 font-semibold hover:bg-white/10">Download CSV</button>
      </div>
      <div className="mt-2 max-h-48 overflow-auto rounded-md border border-white/15">
        <table className="w-full text-left">
          <thead className="sticky top-0 bg-deep">
            <tr>{head.map((h) => <th key={h} className="px-3 py-1.5 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-white/10">
                {r.map((c, j) => <td key={j} className="px-3 py-1">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Controls above a chart, in one wrapping row. */
export function Controls({ children }: { children: ReactNode }) {
  return <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2">{children}</div>;
}
