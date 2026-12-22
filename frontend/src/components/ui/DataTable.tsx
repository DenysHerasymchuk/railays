import { Download01 } from "@untitledui/icons";
import { Table } from "@/components/application/table/table";
import { Button } from "@/components/base/buttons/button";
import { downloadCsv } from "../../lib/csv.ts";

export type TableData = { file: string; head: string[]; rows: (string | number)[][] };

const MAX_ROWS = 200;

export function DataTable({ file, head, rows }: TableData) {
  const shown = rows.slice(0, MAX_ROWS).map((cells, id) => ({ id, cells }));

  return (
    <div>
      <div className="flex items-center justify-between gap-3 px-5 py-3">
        <p className="text-sm text-tertiary">
          {rows.length} {rows.length === 1 ? "row" : "rows"}
          {rows.length > MAX_ROWS && `, the first ${MAX_ROWS} shown`}
        </p>
        <Button size="sm" color="secondary" iconLeading={Download01} onClick={() => downloadCsv(file, head, rows)}>
          Download CSV
        </Button>
      </div>
      <div className="max-h-96 overflow-auto">
        <Table aria-label={file} size="sm">
          <Table.Header>
            {head.map((label, i) => (
              <Table.Head key={label} id={String(i)} isRowHeader={i === 0} label={label} />
            ))}
          </Table.Header>
          <Table.Body items={shown}>
            {(row) => (
              <Table.Row id={row.id}>
                {row.cells.map((value, i) => (
                  <Table.Cell key={head[i]}>{value}</Table.Cell>
                ))}
              </Table.Row>
            )}
          </Table.Body>
        </Table>
      </div>
    </div>
  );
}
