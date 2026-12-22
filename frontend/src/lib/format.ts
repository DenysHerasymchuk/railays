export const pad = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;


export const uniq = <T,>(values: T[]): T[] => [...new Set(values)].sort() as T[];
