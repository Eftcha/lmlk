"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { cn } from "@/lib/utils";

export type PagerProps = {
  /** e.g. "Baskets of L312" or "Loci list" */
  label: string;
  pos: number;
  total: number;
  prev: { href: string; title: string } | null;
  next: { href: string; title: string } | null;
  /** The list this record was opened from (on the right page), if any. */
  backHref?: string;
};

const NOT_FILTERS = new Set(["sort", "dir", "page"]);
/** Does this list address narrow the list (search, season, area, column or advanced filter …)? */
function isFiltered(href: string): boolean {
  const i = href.indexOf("?");
  if (i < 0) return false;
  for (const [k, v] of new URLSearchParams(href.slice(i + 1))) if (v && !NOT_FILTERS.has(k)) return true;
  return false;
}

/** Typing in a field, or an open dialog or image viewer, keeps the arrow keys for itself. */
function keysBelongElsewhere(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return true;
  const t = e.target instanceof Element ? e.target : null;
  if (t?.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='dialog'], [data-image-viewer]")) return true;
  return !!document.querySelector("[role='dialog'][data-state='open'], [data-image-viewer][data-modal='true']");
}

/**
 * "‹ 3 / 12 ›" in a record's header: move to the previous or next record of the same list without going back.
 * The ← and → keys do the same. The open tab (#baskets …) is kept.
 */
export function RecordPager({ label: given, pos, total, prev, next, backHref }: PagerProps) {
  const router = useRouter();
  // "Loci list" → "Filtered loci list" when the list it came from had a search or filter (not only a sort).
  const label = backHref && given.endsWith(" list") && isFiltered(backHref) ? `Filtered ${given[0].toLowerCase()}${given.slice(1)}` : given;
  const go = (href: string) => router.push(href + window.location.hash, { scroll: false });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (keysBelongElsewhere(e)) return;
      const target = e.key === "ArrowLeft" ? prev : next;
      if (!target) return;
      e.preventDefault();
      router.push(target.href + window.location.hash, { scroll: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, router]);

  const btn = "flex size-8 items-center justify-center rounded-lg border bg-card text-foreground shadow-xs transition-colors hover:bg-muted pointer-coarse:size-11";
  const off = "pointer-events-none opacity-35";
  return (
    <nav className="flex items-center gap-1.5" aria-label={`${label}: ${pos} of ${total}`}>
      {backHref ? (
        <Link href={backHref} className="mr-1 hidden items-center gap-1 text-xs text-muted-foreground hover:text-foreground sm:flex" title="Back to the list">
          <List className="size-3.5" />{label}
        </Link>
      ) : (
        <span className="mr-1 hidden text-xs text-muted-foreground sm:inline">{label}</span>
      )}
      <Link
        href={prev?.href ?? "#"} aria-disabled={!prev} tabIndex={prev ? undefined : -1}
        onClick={(e) => { e.preventDefault(); if (prev) go(prev.href); }}
        className={cn(btn, !prev && off)} title={prev ? `Previous: ${prev.title} (←)` : "This is the first one"} aria-label="Previous"
      >
        <ChevronLeft className="size-4" />
      </Link>
      <span className="min-w-14 text-center text-xs tabular-nums text-muted-foreground">{pos} / {total}</span>
      <Link
        href={next?.href ?? "#"} aria-disabled={!next} tabIndex={next ? undefined : -1}
        onClick={(e) => { e.preventDefault(); if (next) go(next.href); }}
        className={cn(btn, !next && off)} title={next ? `Next: ${next.title} (→)` : "This is the last one"} aria-label="Next"
      >
        <ChevronRight className="size-4" />
      </Link>
    </nav>
  );
}
