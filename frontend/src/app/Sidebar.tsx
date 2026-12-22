import { ChevronDown, Grid01 } from "@untitledui/icons";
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
      <nav aria-label="Sections" className="px-4 pt-5">
        <details open className="group">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-wide text-tertiary hover:bg-primary_hover">
            <Grid01 className="size-4" aria-hidden />
            <span className="flex-1">Dashboard</span>
            <ChevronDown className="size-4 group-open:-scale-y-100" aria-hidden />
          </summary>
          <ul className="mt-1 flex flex-col gap-0.5">
            {SECTIONS.map(({ path, label, icon: Icon }) => (
              <li key={path}>
                <NavLink
                  to={{ pathname: path, search }}
                  onClick={onNavigate}
                  end
                  className={({ isActive }) =>
                    cx("flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold hover:bg-primary_hover", isActive ? "bg-secondary text-primary" : "text-secondary")
                  }
                >
                  <Icon className="size-5 shrink-0 text-fg-quaternary" aria-hidden />
                  {label}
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
