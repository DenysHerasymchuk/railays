import { useLocation } from "react-router";
import { NavList } from "@/components/application/app-navigation/base-components/nav-list";
import { Button } from "@/components/base/buttons/button";
import { Toggle } from "@/components/base/toggle/toggle";
import { WIDGETS } from "../lib/widgets.ts";
import { useData } from "../state/data.tsx";
import { useWidgets } from "../state/widgets.tsx";
import { Brand } from "./Brand.tsx";
import { navItems } from "./nav.ts";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname, search } = useLocation();
  const { enabled, toggle, reset } = useWidgets();
  const { summaryAll } = useData();

  return (
    <aside className="flex h-full w-72 max-w-full flex-col overflow-y-auto border-r border-secondary bg-primary" onClick={onNavigate}>
      <div className="px-5 pt-5">
        <Brand />
      </div>

      <NavList activeUrl={`${pathname}${search}`} items={navItems(search)} />

      <section className="mt-6 flex flex-col gap-3 border-t border-secondary px-5 pt-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-primary">Overview cards</h2>
          <Button size="sm" color="link-color" onClick={reset}>
            Show all
          </Button>
        </div>
        <p className="text-xs text-tertiary">Choose what the Overview page shows.</p>
        <ul className="flex flex-col gap-2.5">
          {WIDGETS.map((widget) => (
            <li key={widget.id}>
              <Toggle size="sm" label={widget.title} isSelected={enabled.has(widget.id)} onChange={() => toggle(widget.id)} />
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-auto px-5 py-5 text-xs text-tertiary">
        {summaryAll ? (
          <>
            {summaryAll.n.toLocaleString("en")} departures, {summaryAll.stations} stations, {summaryAll.days} {summaryAll.days === 1 ? "day" : "days"}.
          </>
        ) : (
          "Loading the data..."
        )}
      </footer>
    </aside>
  );
}
