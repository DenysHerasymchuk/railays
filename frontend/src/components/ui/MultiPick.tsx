import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "@untitledui/icons";

type Item = { id: string | number; label: string };
type MultiPickProps = { label: string; items: Item[]; selected: (string | number)[]; onChange: (ids: (string | number)[]) => void };

export function MultiPick({ label, items, selected, onChange }: MultiPickProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const toggle = (id: string | number) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div ref={box} className="relative" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen(!open)}
        className="flex h-9 w-40 cursor-pointer items-center justify-between gap-2 rounded-lg bg-primary px-3 text-sm text-secondary shadow-xs ring-1 ring-primary hover:bg-primary_hover"
      >
        <span className={selected.length ? "font-medium text-primary" : "text-placeholder"}>{selected.length ? `${label} (${selected.length})` : label}</span>
        <ChevronDown className="size-4 text-fg-quaternary" aria-hidden />
      </button>
      {open && (
        <ul className="absolute z-20 mt-1 max-h-64 w-52 overflow-y-auto rounded-lg bg-primary p-1 shadow-lg ring-1 ring-secondary">
          {items.map((item) => (
            <li key={item.id}>
              <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-secondary hover:bg-secondary">
                <input type="checkbox" className="accent-brand-500" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
                {item.label}
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
