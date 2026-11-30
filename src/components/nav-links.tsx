"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Castle, Gem, Layers, Leaf, LayoutDashboard, MessagesSquare, Shapes, type LucideIcon } from "lucide-react";
import { Bucket } from "@/components/icons";
import { readRecent, RECENT_EVENT } from "@/components/recent";
import type { EntityKey } from "@/lib/entities";
import { cn } from "@/lib/utils";

export const NAV: { to: string; label: string; icon: LucideIcon; mobile?: boolean; divider?: boolean }[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/loci", label: "Loci", icon: Layers, mobile: true },
  { to: "/features", label: "Features", icon: Castle, mobile: true },
  { to: "/baskets", label: "Baskets", icon: Bucket, mobile: true },
  { to: "/objects", label: "Objects", icon: Gem, mobile: true },
  { to: "/types", label: "Pottery types", icon: Shapes },
  { to: "/botany", label: "Archaeobotany", icon: Leaf },
  { to: "/suggestions", label: "Suggestions", icon: MessagesSquare, divider: true },
];

// Moving between sections takes you back to where you were (on this device):
// - Loci, Features, Baskets… open the record of that kind you viewed last, so switching from a basket to its
//   locus and back needs no searching; the menu shows its number next to the name.
// - From inside a section (its list or one of its records) the same menu item opens the list, as you left it:
//   filters, sort and page ("Clear all" on the list starts afresh).
const SECTIONS: Record<string, EntityKey> = {
  "/loci": "locus", "/features": "feature", "/baskets": "basket", "/objects": "object", "/types": "pottery_type", "/botany": "archaeobotany",
};
const listKey = (to: string) => `azk.list:${to}`;
/** "14/W1/L411" -> "L411", "Basket 52532" -> "52532", "52532/50 Pestle" -> "52532/50". */
const shortLabel = (kind: EntityKey, label: string) =>
  kind === "locus" || kind === "feature" ? label.split("/").pop()! : kind === "basket" ? label.replace(/^Basket\s+/, "") : label.split(" ")[0];

type Target = { href: string; record?: string };
function useNavTargets(path: string): (to: string) => Target {
  const search = useSearchParams().toString();
  const [lists, setLists] = useState<Record<string, string>>({});
  const [last, setLast] = useState<Record<string, { href: string; label: string }>>({});
  useEffect(() => {
    try {
      if (SECTIONS[path]) {
        const keep = new URLSearchParams(search);
        keep.delete("list");
        localStorage.setItem(listKey(path), keep.toString());
      }
    } catch { /* private window: plain links */ }
    const load = () => {
      const l: Record<string, string> = {}, r: Record<string, { href: string; label: string }> = {};
      try { for (const to of Object.keys(SECTIONS)) { const v = localStorage.getItem(listKey(to)); if (v) l[to] = v; } } catch { /* ignore */ }
      const recent = readRecent();
      for (const [to, kind] of Object.entries(SECTIONS)) {
        const item = recent.find((i) => i.kind === kind);
        if (item) r[to] = { href: item.href, label: shortLabel(kind, item.label) };
      }
      setLists(l);
      setLast(r);
    };
    load();
    window.addEventListener(RECENT_EVENT, load);
    return () => window.removeEventListener(RECENT_EVENT, load);
  }, [path, search]);
  return (to) => {
    const list = lists[to] ? `${to}?${lists[to]}` : to;
    const inSection = path === to || path.startsWith(to + "/");
    if (!SECTIONS[to] || inSection || !last[to]) return { href: list };
    return { href: last[to].href, record: last[to].label };
  };
}

/** Small counts next to menu items (e.g. new suggestions, for admins), keyed by the item's address. */
export type NavBadges = Record<string, number>;

const isActive = (path: string, to: string) => (to === "/" ? path === "/" : path === to || path.startsWith(to + "/"));

/** Sidebar navigation (desktop). `collapsed` shows icons only. */
export function SidebarNav({ collapsed = false, badges = {} }: { collapsed?: boolean; badges?: NavBadges }) {
  const path = usePathname();
  const targetFor = useNavTargets(path);
  return <SidebarLinks path={path} collapsed={collapsed} badges={badges} targetFor={targetFor} />;
}

export function SidebarNavFallback({ collapsed = false }: { collapsed?: boolean }) {
  return <SidebarLinks path="" collapsed={collapsed} badges={{}} />;
}

function SidebarLinks({ path, collapsed, badges, targetFor = (to) => ({ href: to }) }: { path: string; collapsed: boolean; badges: NavBadges; targetFor?: (to: string) => Target }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ to, label, icon: Icon, divider }) => {
        const active = isActive(path, to);
        const count = badges[to] ?? 0;
        const target = targetFor(to);
        const tip = target.record ? `${label}: back to ${target.record}` : collapsed ? (count ? `${label} (${count} new)` : label) : undefined;
        return (
          <Link
            key={to}
            href={target.href}
            title={tip}
            className={cn(
              "relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              active ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-xs" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              collapsed && "justify-center px-0",
              divider && "mt-3 before:absolute before:inset-x-1 before:-top-2 before:border-t before:border-sidebar-border",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {!collapsed && <span className="flex-1">{label}</span>}
            {!collapsed && target.record && (
              <span className={cn("code max-w-24 truncate text-[11px] font-normal", active ? "opacity-80" : "text-muted-foreground")}>{target.record}</span>
            )}
            {count > 0 && (
              <span
                className={cn(
                  "rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-5 text-primary-foreground tabular-nums",
                  active && "bg-sidebar-primary-foreground text-sidebar-primary",
                  collapsed && "absolute -top-1 right-1 px-1 text-[10px] leading-4",
                )}
                aria-label={`${count} new`}
              >
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Bottom tab bar on tablets and phones: the four lists people use all day, within thumb reach. */
export function BottomTabs() {
  const path = usePathname();
  const targetFor = useNavTargets(path);
  return <BottomLinks path={path} targetFor={targetFor} />;
}

export function BottomTabsFallback() {
  return <BottomLinks path="" />;
}

function BottomLinks({ path, targetFor = (to) => ({ href: to }) }: { path: string; targetFor?: (to: string) => Target }) {
  return (
    <>
      {NAV.filter((n) => n.mobile).map(({ to, label, icon: Icon }) => {
        const active = isActive(path, to);
        const target = targetFor(to);
        return (
          <Link key={to} href={target.href} title={target.record ? `${label}: back to ${target.record}` : undefined}
            className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium", active ? "text-primary" : "text-muted-foreground")}>
            <Icon className={cn("size-5", active && "stroke-[2.25]")} />
            <span className="max-w-full truncate px-1">{target.record ?? label}</span>
          </Link>
        );
      })}
    </>
  );
}
