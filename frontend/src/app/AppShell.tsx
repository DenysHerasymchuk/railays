import { useEffect, useState } from "react";
import { Outlet } from "react-router";
import { CommandPalette } from "./CommandPalette.tsx";
import { FilterBar } from "./FilterBar.tsx";
import { Sidebar } from "./Sidebar.tsx";
import { TopBar } from "./TopBar.tsx";

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh bg-secondary">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <Sidebar />
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-overlay/70" onClick={() => setMenuOpen(false)} />
          <div className="relative h-full w-72 max-w-full">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="lg:pl-72">
        <TopBar onOpenMenu={() => setMenuOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
        <FilterBar />
        <main className="px-4 pb-10 pt-5 md:px-8">
          <Outlet />
        </main>
      </div>

      <CommandPalette isOpen={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
