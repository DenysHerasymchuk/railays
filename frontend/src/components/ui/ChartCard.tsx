import type { ReactNode } from "react";
import { useLocation } from "react-router";
import { ArrowUpRight, Download01 } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { downloadCsv } from "../../lib/csv.ts";
import type { Story } from "../../lib/types.ts";
import { useData } from "../../state/data.tsx";
import { DataTable, type TableData } from "./DataTable.tsx";
import { Skeleton } from "./Skeleton.tsx";

type ChartCardProps = {
  title: string;
  story?: Story;
  controls?: ReactNode;
  matching: number;
  table?: TableData;
  openTo?: string;
  expanded?: boolean;
  tall?: boolean;
  className?: string;
  children: ReactNode;
};

export function ChartCard({ title, story, controls, matching, table, openTo, expanded = false, tall = false, className, children }: ChartCardProps) {
  const { status, error } = useData();
  const { search } = useLocation();
  const ready = status === "ready" && matching > 0;
  const height = expanded ? "h-[30rem]" : tall ? "h-[26rem]" : "h-72";

  return (
    <section className={cx("flex min-w-0 flex-col rounded-xl bg-primary shadow-xs ring-1 ring-secondary", className)}>
      <header className="flex items-start gap-3 px-5 pt-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-md font-semibold text-primary">{title}</h2>
          {ready && story && <p className={cx("mt-0.5 text-sm text-tertiary", !expanded && "line-clamp-2")}>{story.headline}</p>}
        </div>
        {ready && table && !expanded && (
          <Button size="sm" color="tertiary" iconLeading={Download01} aria-label={`Download ${title} as CSV`} onClick={() => downloadCsv(table.file, table.head, table.rows)} />
        )}
        {openTo && (
          <Button size="sm" color="tertiary" iconLeading={ArrowUpRight} aria-label={`Open ${title}`} href={`${openTo}${search}`} />
        )}
      </header>

      {controls && <div className="flex flex-wrap items-center gap-2 px-5 pt-3">{controls}</div>}

      <div className={cx("px-3 pb-3 pt-3", height)}>
        {status === "loading" ? (
          <Skeleton className="size-full" />
        ) : status === "error" ? (
          <Message tone="error">Could not load the data: {error}. Start the API and reload the page.</Message>
        ) : matching === 0 ? (
          <Message>No departures match the filters.</Message>
        ) : (
          children
        )}
      </div>

      {ready && expanded && story?.body && <p className="px-5 pb-4 text-sm text-tertiary">{story.body}</p>}
      {ready && expanded && table && (
        <div className="border-t border-secondary">
          <DataTable {...table} />
        </div>
      )}
    </section>
  );
}

function Message({ tone, children }: { tone?: "error"; children: ReactNode }) {
  return (
    <div className={cx("flex size-full items-center justify-center rounded-lg bg-secondary px-6 text-center text-sm", tone === "error" ? "text-error-primary" : "text-tertiary")}>
      {children}
    </div>
  );
}
