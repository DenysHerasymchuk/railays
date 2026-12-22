const STEPS = [
  { title: "Collect", text: "Every 15 minutes a Lambda asks iRail for the live board of each station and De Lijn for its stops. Open-Meteo adds the weather per hour. Raw answers are stored as they arrive." },
  { title: "Clean", text: "A second job drops duplicates, fixes types and times, and writes curated tables. Rows that fail a check go to a separate folder with the reason." },
  { title: "Store", text: "Curated tables load into MySQL, so the data can be queried with plain SQL." },
  { title: "Export", text: "A nightly job writes the tables back out as CSV files, one folder per table." },
  { title: "Serve", text: "The Rust API reads the newest export and answers with JSON. This app fetches the departures once and works everything else out in the browser." },
];

export function PipelinePage() {
  return (
    <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {STEPS.map((step, i) => (
        <li key={step.title} className="rounded-xl bg-primary p-5 shadow-xs ring-1 ring-secondary">
          <div className="flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-full bg-brand-primary text-sm font-bold text-brand-secondary">{i + 1}</span>
            <h2 className="text-md font-semibold text-primary">{step.title}</h2>
          </div>
          <p className="mt-3 text-sm text-tertiary">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
