"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Castle, Gem, Layers, Leaf, LayoutDashboard, MessagesSquare, Shapes, type LucideIcon } from "lucide-react";
import { Bucket } from "@/components/icons";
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

/** Small counts next to menu items (e.g. new suggestions, for admins), keyed by the item's address. */
export type NavBadges = Record<string, number>;

const isActive = (path: string, to: string) => (to === "/" ? path === "/" : path === to || path.startsWith(to + "/"));

/** Sidebar navigation (desktop). `collapsed` shows icons only. */
export function SidebarNav({ collapsed = false, badges = {} }: { collapsed?: boolean; badges?: NavBadges }) {
  const path = usePathname();
  return <SidebarLinks path={path} collapsed={collapsed} badges={badges} />;
}

export function SidebarNavFallback({ collapsed = false }: { collapsed?: boolean }) {
  return <SidebarLinks path="" collapsed={collapsed} badges={{}} />;
}

function SidebarLinks({ path, collapsed, badges }: { path: string; collapsed: boolean; badges: NavBadges }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ to, label, icon: Icon, divider }) => {
        const active = isActive(path, to);
        const count = badges[to] ?? 0;
        return (
          <Link
            key={to}
            href={to}
            title={collapsed ? (count ? `${label} (${count} new)` : label) : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              active ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-xs" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              collapsed && "justify-center px-0",
              divider && "mt-3 before:absolute before:inset-x-1 before:-top-2 before:border-t before:border-sidebar-border",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {!collapsed && <span className="flex-1">{label}</span>}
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
  return <BottomLinks path={path} />;
}

export function BottomTabsFallback() {
  return <BottomLinks path="" />;
}

function BottomLinks({ path }: { path: string }) {
  return (
    <>
      {NAV.filter((n) => n.mobile).map(({ to, label, icon: Icon }) => {
        const active = isActive(path, to);
        return (
          <Link key={to} href={to} className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium", active ? "text-primary" : "text-muted-foreground")}>
            <Icon className={cn("size-5", active && "stroke-[2.25]")} />
            {label}
          </Link>
        );
      })}
    </>
  );
}
