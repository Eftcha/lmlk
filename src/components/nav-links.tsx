"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, Castle, Gem, Layers, Leaf, LayoutDashboard, Shapes, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const NAV: { to: string; label: string; icon: LucideIcon; mobile?: boolean }[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/loci", label: "Loci", icon: Layers, mobile: true },
  { to: "/features", label: "Features", icon: Castle, mobile: true },
  { to: "/baskets", label: "Baskets", icon: Boxes, mobile: true },
  { to: "/objects", label: "Objects", icon: Gem, mobile: true },
  { to: "/types", label: "Pottery types", icon: Shapes },
  { to: "/botany", label: "Archaeobotany", icon: Leaf },
];

const isActive = (path: string, to: string) => (to === "/" ? path === "/" : path === to || path.startsWith(to + "/"));

/** Sidebar navigation (desktop). `collapsed` shows icons only. */
export function SidebarNav({ collapsed = false }: { collapsed?: boolean }) {
  const path = usePathname();
  return <SidebarLinks path={path} collapsed={collapsed} />;
}

export function SidebarNavFallback({ collapsed = false }: { collapsed?: boolean }) {
  return <SidebarLinks path="" collapsed={collapsed} />;
}

function SidebarLinks({ path, collapsed }: { path: string; collapsed: boolean }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ to, label, icon: Icon }) => {
        const active = isActive(path, to);
        return (
          <Link
            key={to}
            href={to}
            title={collapsed ? label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              active ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-xs" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {!collapsed && <span>{label}</span>}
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
