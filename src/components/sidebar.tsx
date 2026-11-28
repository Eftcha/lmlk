"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen, Pickaxe } from "lucide-react";
import { SearchButton } from "@/components/command-menu";
import { cn } from "@/lib/utils";

const KEY = "azk.sidebar.collapsed";

export function Logo({ withText = true }: { withText?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
        <Pickaxe className="size-4" />
      </span>
      {withText && (
        <span className="leading-tight">
          Tel Azekah
          <span className="block text-[11px] font-normal text-muted-foreground">Excavation database</span>
        </span>
      )}
    </Link>
  );
}

/** Desktop sidebar; collapses to icons. The choice is remembered on this device. */
export function Sidebar({ nav, navCollapsed, footer, theme }: { nav: ReactNode; navCollapsed: ReactNode; footer: ReactNode; theme: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read the remembered choice once, in the browser
      setCollapsed(localStorage.getItem(KEY) === "1");
    } catch { /* private window */ }
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      try { localStorage.setItem(KEY, c ? "0" : "1"); } catch { /* ignore */ }
      return !c;
    });
  };
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col gap-4 border-r bg-sidebar p-3 text-sidebar-foreground transition-[width] duration-200 lg:flex",
        collapsed ? "w-16" : "w-60",
      )}
    >
      <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between")}>
        <Logo withText={!collapsed} />
      </div>
      <SearchButton compact={collapsed} className={collapsed ? "mx-auto" : undefined} />
      <div className="flex-1 overflow-y-auto">{collapsed ? navCollapsed : nav}</div>
      <div className={cn("flex items-center gap-1", collapsed ? "flex-col" : "")}>
        {theme}
        <button
          onClick={toggle}
          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>
      <div className="border-t pt-3">{collapsed ? null : footer}</div>
    </aside>
  );
}
