import { ChevronDown, Home01 } from "@untitledui/icons";
import { NavLink, useLocation } from "react-router";
import { cx } from "@/utils/cx";
import { useData } from "../state/data.tsx";
import { Brand } from "./Brand.tsx";
import { SECTIONS } from "./nav.ts";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { search } = useLocation();
  const { summaryAll } = useData();

  return (
    <aside className="flex h-full w-64 max-w-full flex-col overflow-y-auto border-r border-secondary bg-primary">
      <div className="px-5 pb-2 pt-6">
        <Brand />
      </div>
      <nav aria-label="Sections">
      <details open className="group px-4 pt-5">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold text-secondary hover:bg-primary_hover">
          <Home01 className="size-5 text-fg-quaternary" aria-hidden />
          <span className="flex-1">Overview</span>
          <ChevronDown className="size-4 text-fg-quaternary group-open:-scale-y-100" aria-hidden />
        </summary>
        <ul className="mt-1 flex flex-col gap-0.5">
          {SECTIONS.map((section) => (
            <li key={section.path}>
              <NavLink
                to={{ pathname: section.path, search }}
                onClick={onNavigate}
                end
                className={({ isActive }) => cx("block rounded-md py-2 pl-11 pr-3 text-sm font-semibold hover:bg-primary_hover", isActive ? "bg-secondary text-primary" : "text-secondary")}
              >
                {section.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </details>
      </nav>
      <div className="mt-auto px-5 py-5 text-xs text-tertiary">
        {summaryAll ? `${summaryAll.n.toLocaleString("en")} departures, ${summaryAll.stations} stations, ${summaryAll.days} ${summaryAll.days === 1 ? "day" : "days"}` : "Loading the data..."}
      </div>
    </aside>
  );
}
