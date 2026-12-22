import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_WIDGETS, parseWidgets, type WidgetId } from "../lib/widgets.ts";

type WidgetsValue = {
  enabled: Set<WidgetId>;
  toggle: (id: WidgetId) => void;
  reset: () => void;
};

const STORAGE_KEY = "railays.widgets";

const WidgetsContext = createContext<WidgetsValue | null>(null);

export function WidgetsProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<WidgetId[]>(() => parseWidgets(localStorage.getItem(STORAGE_KEY)));

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)), [ids]);

  const toggle = useCallback(
    (id: WidgetId) => setIds((current) => DEFAULT_WIDGETS.filter((known) => (known === id ? !current.includes(id) : current.includes(known)))),
    []
  );
  const reset = useCallback(() => setIds(DEFAULT_WIDGETS), []);
  const value = useMemo(() => ({ enabled: new Set(ids), toggle, reset }), [ids, toggle, reset]);

  return <WidgetsContext.Provider value={value}>{children}</WidgetsContext.Provider>;
}

export function useWidgets(): WidgetsValue {
  const value = useContext(WidgetsContext);
  if (!value) throw new Error("useWidgets must be used inside WidgetsProvider");
  return value;
}
