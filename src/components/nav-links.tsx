"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/loci", "Loci"],
  ["/features", "Features"],
  ["/baskets", "Baskets"],
  ["/objects", "Objects"],
  ["/types", "Types"],
  ["/botany", "Botany"],
] as const;

/** Same links without the active highlight, shown while the address is not known yet. */
export function NavLinksFallback() {
  return <Links path="" />;
}

export function NavLinks() {
  return <Links path={usePathname()} />;
}

function Links({ path }: { path: string }) {
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto text-sm">
      {LINKS.map(([to, label]) => {
        const active = path === to || path.startsWith(to + "/");
        return (
          <Link
            key={to}
            href={to}
            className={`whitespace-nowrap rounded-md px-2.5 py-1.5 ${
              active ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
