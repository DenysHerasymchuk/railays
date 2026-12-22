const cell = (value: string | number): string => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export function toCsv(head: string[], rows: (string | number)[][]): string {
  return [head, ...rows].map((row) => row.map(cell).join(",")).join("\n");
}

export function downloadCsv(file: string, head: string[], rows: (string | number)[][]): void {
  const url = URL.createObjectURL(new Blob([toCsv(head, rows)], { type: "text/csv" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: `${file}.csv` });
  link.click();
  URL.revokeObjectURL(url);
}
