import { useMemo, useState } from "react";
import { ChartCard } from "../../components/ui/ChartCard.tsx";
import { Segmented } from "../../components/ui/Segmented.tsx";
import { crossTab } from "../../lib/agg.ts";
import { applyFilters, DIM_KEY } from "../../lib/filters.ts";
import { pad } from "../../lib/format.ts";
import { HEAT_DIMS } from "../../lib/options.ts";
import { heatStory, MIN_CELL_N } from "../../lib/story.ts";
import type { Dim } from "../../lib/types.ts";
import { cx } from "@/utils/cx";
import { PATHS } from "../../routes/paths.ts";
import { useData } from "../../state/data.tsx";

export function HeatmapCard({ expanded = false }: { expanded?: boolean }) {
  const { deps, filters, pick } = useData();
  const [rowDim, setRowDim] = useState<Dim>("station");
  const [colDim, setColDim] = useState<Dim>("hour");

  const data = useMemo(() => applyFilters(deps, filters, [DIM_KEY[rowDim], DIM_KEY[colDim]]), [deps, filters, rowDim, colDim]);
  const cells = useMemo(() => crossTab(data, rowDim, colDim), [data, rowDim, colDim]);

  const grid = useMemo(() => {
    const rowMean = new Map<string, { sum: number; n: number }>();
    for (const c of cells) {
      const entry = rowMean.get(c.row) ?? { sum: 0, n: 0 };
      rowMean.set(c.row, { sum: entry.sum + c.avg_delay_min * c.n, n: entry.n + c.n });
    }
    const rows = [...rowMean.entries()].sort((a, b) => b[1].sum / b[1].n - a[1].sum / a[1].n).map(([row]) => row);
    const cols = [...new Set(cells.map((c) => c.col))].sort();
    const byKey = new Map(cells.map((c) => [`${c.row}|${c.col}`, c]));
    return { rows, cols, byKey, max: Math.max(...cells.map((c) => c.avg_delay_min), 0.1) };
  }, [cells]);

  const rowH = expanded ? "h-10" : "h-6";
  const limit = expanded ? Infinity : 10;
  const selectedOf = (dim: Dim) => filters[DIM_KEY[dim]].map((x) => (dim === "hour" ? pad(Number(x)) : String(x)));
  const rowSelected = selectedOf(rowDim);
  const colSelected = selectedOf(colDim);

  const setRows = (dim: Dim) => {
    setRowDim(dim);
    if (dim === colDim) setColDim(HEAT_DIMS.find(([d]) => d !== dim)![0]);
  };
  const setCols = (dim: Dim) => {
    setColDim(dim);
    if (dim === rowDim) setRowDim(HEAT_DIMS.find(([d]) => d !== dim)![0]);
  };

  return (
    <ChartCard
      title="Heatmap"
      story={cells.length ? heatStory(cells) : undefined}
      controls={
        <>
          <Segmented label="Rows" options={HEAT_DIMS} value={rowDim} onChange={setRows} />
          <Segmented label="Columns" options={HEAT_DIMS} value={colDim} onChange={setCols} />
        </>
      }
      matching={cells.length}
      openTo={expanded ? undefined : PATHS.stations}
      expanded={expanded}
      table={{ file: "heatmap", head: [rowDim, colDim, "Mean delay (min)", "Departures"], rows: cells.map((c) => [c.row, c.col, c.avg_delay_min, c.n]) }}
    >
      <div className="size-full overflow-auto">
        <table className="w-full border-separate border-spacing-0.5 text-xs">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">{rowDim}</span></th>
              {grid.cols.map((col) => (
                <th key={col} scope="col" className={cx("px-1 pb-1 font-medium text-tertiary", colSelected.includes(col) && "text-primary")}>
                  <button type="button" className="cursor-pointer" onClick={() => pick(colDim, col)}>
                    {colDim === "hour" ? col.slice(0, 2) : col}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.rows.slice(0, limit).map((row) => (
              <tr key={row}>
                <th scope="row" className={cx("max-w-40 truncate pr-2 text-left font-medium text-secondary", rowSelected.includes(row) && "text-primary")}>
                  <button type="button" className="max-w-40 cursor-pointer truncate" onClick={() => pick(rowDim, row)}>
                    {row}
                  </button>
                </th>
                {grid.cols.map((col) => {
                  const cell = grid.byKey.get(`${row}|${col}`);
                  const picked = rowSelected.includes(row) || colSelected.includes(col);
                  const any = rowSelected.length + colSelected.length > 0;
                  return (
                    <td key={col} className="p-0">
                      {cell ? (
                        <button
                          type="button"
                          title={`${row}, ${col}: mean ${cell.avg_delay_min} min, ${cell.n} departures`}
                          onClick={() => {
                            pick(rowDim, row);
                            pick(colDim, col);
                          }}
                          aria-label={`${row}, ${col}: mean ${cell.avg_delay_min} min, ${cell.n} departures`}
                          className={cx("block w-full min-w-5 cursor-pointer rounded-sm", rowH)}
                          style={{
                            background: `color-mix(in oklab, var(--chart-delay) ${Math.round(12 + 88 * Math.min(Math.max(cell.avg_delay_min, 0) / grid.max, 1))}%, transparent)`,
                            opacity: any && !picked ? 0.35 : cell.n < MIN_CELL_N ? 0.5 : 1,
                          }}
                        />
                      ) : (
                        <div className={cx("rounded-sm bg-secondary", rowH)} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!expanded && grid.rows.length > limit && <p className="pt-2 text-xs text-tertiary">Showing the {limit} highest of {grid.rows.length}. Open the Stations page for more.</p>}
      </div>
    </ChartCard>
  );
}
