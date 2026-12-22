import { Menu02, Moon01, SearchLg, Sun } from "@untitledui/icons";
import { useLocation } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { useTheme } from "../state/theme.tsx";
import { useData } from "../state/data.tsx";
import { sectionFor } from "./nav.ts";

const day = (utc: string) => new Date(utc.replace(" ", "T") + "Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

type TopBarProps = { onOpenMenu: () => void; onOpenSearch: () => void };

export function TopBar({ onOpenMenu, onOpenSearch }: TopBarProps) {
  const { pathname } = useLocation();
  const { theme, toggle } = useTheme();
  const { summaryAll, status } = useData();
  const section = sectionFor(pathname);

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 pt-5 md:px-8">
      <Button className="lg:hidden" size="sm" color="secondary" iconLeading={Menu02} aria-label="Open the menu" onClick={onOpenMenu} />
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold text-primary md:text-2xl">{section.label}</h1>
        <p className="text-sm text-tertiary">{section.description}</p>
      </div>

      {status === "error" ? (
        <Badge color="error" size="md" type="pill-color">
          API not reachable
        </Badge>
      ) : summaryAll ? (
        <Badge color="brand" size="md" type="pill-color">
          Data from {day(summaryAll.first_scheduled_utc)} to {day(summaryAll.last_scheduled_utc)}
        </Badge>
      ) : null}

      <Button size="md" color="secondary" iconLeading={SearchLg} onClick={onOpenSearch}>
        <span className="hidden sm:inline">Search</span>
        <kbd className="ml-1 hidden rounded border border-primary px-1.5 text-xs font-medium text-tertiary sm:inline">Ctrl K</kbd>
      </Button>
      <Button
        size="md"
        color="secondary"
        iconLeading={theme === "dark" ? Sun : Moon01}
        aria-label={theme === "dark" ? "Switch to the light theme" : "Switch to the dark theme"}
        onClick={toggle}
      />
    </header>
  );
}
