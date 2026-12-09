"use client";

import Link from "next/link";
import { ChevronsUpDown, LogOut, MessagesSquare, Server, ShieldCheck, Users } from "lucide-react";
import { signOut } from "@/app/auth-actions";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const initials = (name: string) => name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

export function UserMenuClient({ compact, name, email, role }: { compact: boolean; name: string; email: string; role: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex items-center gap-2.5 rounded-lg text-left text-sm outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "p-1" : "w-full p-2",
        )}
        aria-label="Account"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground pointer-coarse:size-9">
          {initials(name)}
        </span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{name}</span>
              <span className="block truncate text-xs capitalize text-muted-foreground">{role}</span>
            </span>
            <ChevronsUpDown className="size-4 text-muted-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? "end" : "start"} side={compact ? "bottom" : "top"} className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="font-medium">{name}</div>
          <div className="truncate text-xs text-muted-foreground">{email}</div>
          <div className="text-xs capitalize text-muted-foreground">{role}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/suggestions"><MessagesSquare /> Suggestions</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/admin/rights"><ShieldCheck /> Role rights</Link>
        </DropdownMenuItem>
        {role === "admin" && (
          <>
            <DropdownMenuItem asChild>
              <Link href="/admin/users"><Users /> Team</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/system"><Server /> System</Link>
            </DropdownMenuItem>
          </>
        )}
        <form action={signOut}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full"><LogOut /> Sign out</button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
