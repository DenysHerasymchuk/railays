const BASE: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:3000";

export async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}/api/${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}
