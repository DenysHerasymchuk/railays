import type { ReactNode } from "react";
import { useLocation } from "react-router";
import { ArrowUpRight, Download01 } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { downloadCsv } from "../../lib/csv.ts";
import type { Story } from "../../lib/types.ts";
import { useData } from "../../state/data.tsx";
import { Skeleton } from "./Skeleton.tsx";

export type TableData = { file: string; head: string[]; rows: (string | number)[][] };

type ChartCardProps = {
  title: string;
  story?: Story;
  controls?: ReactNode;
  matching: number;
  table?: TableData;
  openTo?: string;
  expanded?: boolean;
  className?: string;
  children: ReactNode;
};

export function ChartCard({ title, story, controls, matching, table, openTo, expanded = false, className, children }: ChartCardProps) {
  const { status, error } = useData();
  const { search } = useLocation();
  const ready = status === "ready" && matching > 0;

  return (
    <section className={cx("flex h-full min-h-72 lg:min-h-0 min-w-0 flex-col rounded-xl bg-primary shadow-xs ring-1 ring-secondary", className)}>
      <header className="flex items-start gap-3 px-4 pt-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-md font-semibold text-primary">{title}</h2>
          {ready && story && <p title={story.headline} className={cx("text-sm text-tertiary", !expanded && "line-clamp-1")}>{story.headline}</p>}
        </div>
        {ready && table && <Button size="sm" color="tertiary" iconLeading={Download01} aria-label={`Download ${title} as CSV`} onClick={() => downloadCsv(table.file, table.head, table.rows)} />}
        {openTo && <Button size="sm" color="tertiary" iconLeading={ArrowUpRight} aria-label={`Open ${title}`} href={`${openTo}${search}`} />}
      </header>

      {controls && <div className="flex flex-wrap items-center gap-2 px-4 pt-2">{controls}</div>}

      <div className="min-h-0 flex-1 px-2 pb-2 pt-2">
        {status === "loading" ? (
          <Skeleton className="size-full" />
        ) : status === "error" ? (
          <Message tone="error">Could not load the data ({error}). Reload the page to try again.</Message>
        ) : matching === 0 ? (
          <Message>No departures match the filters.</Message>
        ) : (
          children
        )}
      </div>

      {ready && expanded && story?.body && <p className="px-4 pb-3 text-sm text-tertiary">{story.body}</p>}
    </section>
  );
}

function Message({ tone, children }: { tone?: "error"; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex size-full items-center justify-center rounded-lg bg-secondary px-6 text-center text-sm", tone === "error" ? "text-error-primary" : "text-tertiary")}>
      {children}
    </div>
  );
}
