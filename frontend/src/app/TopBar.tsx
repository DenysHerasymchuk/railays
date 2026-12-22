import { Menu02 } from "@untitledui/icons";
import { useLocation } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { useData } from "../state/data.tsx";
import { sectionFor } from "./nav.ts";

export function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { pathname } = useLocation();
  const { status } = useData();
  const section = sectionFor(pathname);

  return (
    <header className="flex items-center gap-4 px-4 pt-4 md:px-6">
      <Button className="lg:hidden" size="sm" color="secondary" iconLeading={Menu02} aria-label="Open the menu" onClick={onOpenMenu} />
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold text-primary">{section.label}</h1>
        <p className="truncate text-sm text-tertiary">{section.description}</p>
      </div>
      {status === "error" && (
        <Badge color="error" size="md" type="pill-color">
          API not reachable
        </Badge>
      )}
    </header>
  );
}
