import { useLocation } from "react-router";
import { NavList } from "@/components/application/app-navigation/base-components/nav-list";
import { useData } from "../state/data.tsx";
import { Brand } from "./Brand.tsx";
import { navItems } from "./nav.ts";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname, search } = useLocation();
  const { summaryAll } = useData();

  return (
    <aside className="flex h-full w-64 max-w-full flex-col overflow-y-auto border-r border-secondary bg-primary" onClick={onNavigate}>
      <div className="px-5 pb-2 pt-6">
        <Brand />
      </div>
      <NavList activeUrl={`${pathname}${search}`} items={navItems(search)} />
      <footer className="mt-auto px-5 py-5 text-xs text-tertiary">
        {summaryAll ? `${summaryAll.n.toLocaleString("en")} departures, ${summaryAll.stations} stations, ${summaryAll.days} ${summaryAll.days === 1 ? "day" : "days"}` : "Loading the data..."}
      </footer>
    </aside>
  );
}
