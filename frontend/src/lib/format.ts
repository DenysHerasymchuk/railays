export const pad = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;

export const cap = (text: string): string => text[0].toUpperCase() + text.slice(1);

export const uniq = <T,>(values: T[]): T[] => [...new Set(values)].sort() as T[];
