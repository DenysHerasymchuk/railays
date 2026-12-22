// Small statistics helpers for the charts. The API sends numbers; the page derives only what a chart needs.
import type { DistBin, RainPoint } from "./types.ts";

/** Cumulative share of departures (0 to 100) at or below the end of each one-minute bin. */
export function ecdf(bins: DistBin[]): { minutes: number; share: number }[] {
  const total = bins.reduce((a, b) => a + b.count, 0);
  let seen = 0;
  return bins.map((b) => {
    seen += b.count;
    return { minutes: b.from_min + 1, share: total ? Math.round((seen / total) * 1000) / 10 : 0 };
  });
}

/** Ranks with ties given the average rank, which Spearman's rho needs. */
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

/** Spearman rank correlation of the x value (rain, wind or temperature) and delay. NaN when either side has no spread. */
export function spearman(points: RainPoint[]): number {
  if (points.length < 3) return NaN;
  return pearson(ranks(points.map((p) => p.x)), ranks(points.map((p) => p.delay_min)));
}

/** Rough two-sided check at about the 5% level: is rho distinguishable from zero for this many points? */
export function rhoIsClear(rho: number, n: number): boolean {
  if (!Number.isFinite(rho) || n < 4 || Math.abs(rho) >= 1) return Math.abs(rho) === 1 && n >= 4;
  return Math.abs(rho * Math.sqrt((n - 2) / (1 - rho * rho))) > 2;
}

/** Least-squares line through the points, as two end points for drawing. Undefined without spread in x. */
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
