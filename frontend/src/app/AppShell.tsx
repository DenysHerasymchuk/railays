import { useState } from "react";
import { Outlet } from "react-router";
import { FilterBar } from "./FilterBar.tsx";
import { Sidebar } from "./Sidebar.tsx";
import { TopBar } from "./TopBar.tsx";

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-secondary lg:h-dvh lg:overflow-hidden">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <Sidebar />
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-overlay/70" onClick={() => setMenuOpen(false)} />
          <div className="relative h-full w-64 max-w-full">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-h-dvh flex-col lg:h-full lg:pl-64">
        <TopBar onOpenMenu={() => setMenuOpen(true)} />
        <FilterBar />
        <main className="min-h-0 flex-1 px-4 pb-4 pt-4 md:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
