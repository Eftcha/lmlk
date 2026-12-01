"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** `wide`: the tab holds a wide table; while it is open it gets the full width (the side column steps aside). */
export type TabDef = { key: string; label: string; count?: number; wide?: boolean };

/** Tabs for a record page. The open tab is kept in the address (#baskets), so links and Back work. */
export function RecordTabs({ tabs, panels, aside }: { tabs: TabDef[]; panels: Record<string, ReactNode>; aside?: ReactNode }) {
  const [active, setActive] = useState(tabs[0]?.key);
  useEffect(() => {
    const fromHash = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      if (tabs.some((t) => t.key === h)) setActive(h);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);
  const choose = (key: string) => {
    setActive(key);
    history.replaceState(null, "", key === tabs[0].key ? location.pathname + location.search : `#${key}`);
  };
  const wide = !!tabs.find((t) => t.key === active)?.wide;
  return (
    <div className={cn("grid items-start gap-6", !wide && "lg:grid-cols-[minmax(0,1fr)_300px]")}>
    <div className="min-w-0">
      <div role="tablist" aria-label="Record sections" className="-mx-4 mb-4 flex gap-1 overflow-x-auto overflow-y-hidden border-b px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => {
          const on = t.key === active;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={on}
              aria-controls={`panel-${t.key}`}
              onClick={() => choose(t.key)}
              className={cn(
                "-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors pointer-coarse:py-3.5",
                on ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                  {t.count.toLocaleString("en")}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div key={t.key} id={`panel-${t.key}`} role="tabpanel" hidden={t.key !== active} className="space-y-4">
          {panels[t.key]}
        </div>
      ))}
    </div>
    {aside && <div className={cn("order-first lg:order-none", wide && "lg:hidden")}>{aside}</div>}
    </div>
  );
}
