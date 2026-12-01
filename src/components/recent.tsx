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
export const RECENT_EVENT = "azk:recent";
const EVENT = RECENT_EVENT;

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

/** A record that was deleted: no longer offered as "recently viewed" or by the menu. */
export function forgetRecent(path: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(readRecent().filter((i) => i.href.split("?")[0] !== path)));
    window.dispatchEvent(new Event(EVENT));
  } catch { /* ignore */ }
}

/** On a record page: remembers it, by the name it is given (or its heading, once that has arrived). */
export function RecentTracker({ kind, label }: { kind: EntityKey; label?: string }) {
  const path = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    const href = search ? `${path}?${search}` : path;
    const save = (name: string) => {
      const items = [{ kind, label: name, href, at: Date.now() }, ...readRecent().filter((i) => identity(i.href) !== identity(href))].slice(0, MAX);
      try {
        localStorage.setItem(KEY, JSON.stringify(items));
        window.dispatchEvent(new Event(EVENT));
      } catch { /* private window: nothing is remembered */ }
    };
    const clean = (t: string) => t.replace(/^AZK\//, "").replace(/\s+/g, " ").trim();
    if (label) { save(clean(label)); return; }
    // The heading can stream in after this part of the page: look again for a few seconds.
    let tries = 0;
    const timer = setInterval(() => {
      const h = document.querySelector("h1.code")?.textContent;
      if (h || ++tries > 20) { clearInterval(timer); if (h) save(clean(h)); }
    }, 250);
    return () => clearInterval(timer);
  }, [kind, label, path, search]);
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
