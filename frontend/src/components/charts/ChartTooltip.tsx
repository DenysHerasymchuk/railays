export function ChartTooltip({ active, title, lines }: { active?: boolean; title: string; lines: string[] }) {
  if (!active) return null;
  return (
    <div className="rounded-lg bg-primary px-3 py-2 text-sm shadow-lg ring-1 ring-secondary">
      <div className="font-semibold text-primary">{title}</div>
      {lines.map((line) => (
        <div key={line} className="text-tertiary">
          {line}
        </div>
      ))}
    </div>
  );
}
