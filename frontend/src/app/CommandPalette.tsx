import { useMemo, useState, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { SearchLg } from "@untitledui/icons";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { cx } from "@/utils/cx";
import { useData } from "../state/data.tsx";
import { useTheme } from "../state/theme.tsx";
import { useWidgets } from "../state/widgets.tsx";
import { SECTIONS } from "./nav.ts";

type Command = { id: string; label: string; kind: string; run: () => void };

const MAX_RESULTS = 8;

type PaletteProps = { onClose: () => void };

function Palette({ onClose }: PaletteProps) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { options, setFilters, clear } = useData();
  const { toggle: toggleTheme } = useTheme();
  const { reset: showAllCards } = useWidgets();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const commands = useMemo<Command[]>(
    () => [
      ...SECTIONS.map((section) => ({
        id: `go-${section.path}`,
        label: `Go to ${section.label}`,
        kind: "Section",
        run: () => navigate({ pathname: section.path, search }),
      })),
      ...options.stations.map((station) => ({
        id: `station-${station}`,
        label: `Only ${station}`,
        kind: "Station",
        run: () => setFilters((f) => ({ ...f, stations: [station] })),
      })),
      { id: "theme", label: "Switch between the light and dark theme", kind: "Setting", run: toggleTheme },
      { id: "clear", label: "Clear all filters", kind: "Filter", run: clear },
      { id: "cards", label: "Show every Overview card", kind: "Setting", run: showAllCards },
    ],
    [options.stations, navigate, search, setFilters, toggleTheme, clear, showAllCards]
  );

  const shown = commands.filter((command) => command.label.toLowerCase().includes(query.trim().toLowerCase())).slice(0, MAX_RESULTS);

  const run = (command: Command | undefined) => {
    if (!command) return;
    command.run();
    onClose();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") setActive((i) => Math.min(i + 1, shown.length - 1));
    else if (e.key === "ArrowUp") setActive((i) => Math.max(i - 1, 0));
    else if (e.key === "Enter") run(shown[active]);
    else return;
    e.preventDefault();
  };

  return (
    <Dialog aria-label="Search" className="flex flex-col">
      <div className="flex items-center gap-3 border-b border-secondary px-4 py-3">
        <SearchLg className="size-5 text-fg-quaternary" aria-hidden />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Jump to a section or a station"
          aria-label="Search"
          className="w-full bg-transparent text-md text-primary outline-hidden placeholder:text-placeholder"
        />
      </div>
      <ul className="max-h-80 overflow-y-auto p-2">
        {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-tertiary">Nothing matches "{query}".</li>}
        {shown.map((command, i) => (
          <li key={command.id}>
            <button
              type="button"
              onMouseEnter={() => setActive(i)}
              onClick={() => run(command)}
              className={cx("flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-secondary", i === active && "bg-secondary text-primary")}
            >
              <span>{command.label}</span>
              <span className="text-xs text-quaternary">{command.kind}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

type CommandPaletteProps = { isOpen: boolean; onOpenChange: (open: boolean) => void };

export function CommandPalette({ isOpen, onOpenChange }: CommandPaletteProps) {
  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable className="items-start sm:items-start">
      <Modal className="mt-[10vh] max-w-xl">
        <Palette onClose={() => onOpenChange(false)} />
      </Modal>
    </ModalOverlay>
  );
}
