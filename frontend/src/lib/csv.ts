const cell = (value: string | number): string => {
  const raw = String(value);
  const text = typeof value === "string" && /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export function toCsv(head: string[], rows: (string | number)[][]): string {
  return [head, ...rows].map((row) => row.map(cell).join(",")).join("\n");
}

export function downloadCsv(file: string, head: string[], rows: (string | number)[][]): void {
  const url = URL.createObjectURL(new Blob(["\uFEFF", toCsv(head, rows)], { type: "text/csv" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: `${file}.csv` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
