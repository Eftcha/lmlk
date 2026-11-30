"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { History } from "lucide-react";
import type { EntityKey } from "@/lib/entities";

// Records opened recently, remembered on this device (browser storage), so moving between the loci and
// baskets lists never means searching again for the record you were just in.

export type RecentItem = { kind: EntityKey; label: string; href: string; at: number };
const KEY = "azk.recent.v1";
const MAX = 40;
const EVENT = "azk:recent";

export function readRecent(): RecentItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** The same record opened from a list or directly is one entry (only ?dup= tells records apart). */
const identity = (href: string) => {
  const [path, query = ""] = href.split("?");
  const dup = new URLSearchParams(query).get("dup");
  return dup ? `${path}?dup=${dup}` : path;
};

/** On a record page: remembers it, named as in its heading (AZK/ left out). */
export function RecentTracker({ kind }: { kind: EntityKey }) {
  const path = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    const label = document.querySelector("main h1")?.textContent?.replace(/^AZK\//, "").replace(/\s+/g, " ").trim();
    if (!label) return;
    const href = search ? `${path}?${search}` : path;
    const items = [{ kind, label, href, at: Date.now() }, ...readRecent().filter((i) => identity(i.href) !== identity(href))].slice(0, MAX);
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
      window.dispatchEvent(new Event(EVENT));
    } catch { /* private window: nothing is remembered */ }
  }, [kind, path, search]);
  return null;
}

/** Recently opened records, newest first (all kinds, or one). */
export function useRecent(kind?: EntityKey, max = 8): RecentItem[] {
  const [items, setItems] = useState<RecentItem[]>([]);
  useEffect(() => {
    const load = () => setItems(readRecent().filter((i) => !kind || i.kind === kind).slice(0, max));
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener(EVENT, load); window.removeEventListener("storage", load); };
  }, [kind, max]);
  return items;
}

/** On a list page: one click back to the records of this kind you opened last. */
export function RecentStrip({ kind }: { kind: EntityKey }) {
  const items = useRecent(kind, 8);
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="mr-0.5 inline-flex items-center gap-1 text-muted-foreground"><History className="size-3.5" /> Recently viewed</span>
      {items.map((i, n) => (
        <Link key={i.href} href={i.href}
          className={n === 0
            ? "code rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 font-medium text-primary hover:bg-primary/15 pointer-coarse:py-2"
            : "code rounded-full border bg-card px-2.5 py-1 text-foreground hover:border-ring pointer-coarse:py-2"}
          title={n === 0 ? "The one you opened last" : undefined}>
          {i.label}
        </Link>
      ))}
    </div>
  );
}
