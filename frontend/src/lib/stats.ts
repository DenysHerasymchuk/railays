import type { DistBin, RainPoint } from "./types.ts";

export function ecdf(bins: DistBin[]): { minutes: number; share: number }[] {
  const total = bins.reduce((a, b) => a + b.count, 0);
  let seen = 0;
  return bins.map((b) => {
    seen += b.count;
    return { minutes: b.from_min + 1, share: total ? Math.round((seen / total) * 1000) / 10 : 0 };
  });
}

function ranks(xs: number[]): number[] {
  const order = xs.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(xs.length);
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    for (let k = i; k <= j; k++) out[order[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return out;
}

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  const ma = a.reduce((s, x) => s + x, 0) / n;
  const mb = b.reduce((s, x) => s + x, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : NaN;
}

export function spearman(points: RainPoint[]): number {
  if (points.length < 3) return NaN;
  return pearson(ranks(points.map((p) => p.x)), ranks(points.map((p) => p.delay_min)));
}

export function rhoIsClear(rho: number, n: number): boolean {
  if (!Number.isFinite(rho) || n < 4 || Math.abs(rho) >= 1) return Math.abs(rho) === 1 && n >= 4;
  return Math.abs(rho * Math.sqrt((n - 2) / (1 - rho * rho))) > 2;
}

export function trendLine(points: RainPoint[]): { x: number; y: number }[] | undefined {
  const n = points.length;
  if (n < 3) return undefined;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.delay_min, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (sxx === 0) return undefined;
  const slope = points.reduce((s, p) => s + (p.x - mx) * (p.delay_min - my), 0) / sxx;
  const lo = Math.min(...points.map((p) => p.x));
  const hi = Math.max(...points.map((p) => p.x));
  return [lo, hi].map((x) => ({ x, y: my + slope * (x - mx) }));
}
