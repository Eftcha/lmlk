"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Filter, Loader2, X } from "lucide-react";
import { SortIcon } from "@/components/sort-icon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { describeFilter, EMPTY_VALUE, splitList, splitRange, type FilterKind } from "@/lib/col-filters";
import { cn } from "@/lib/utils";

export type Value = { v: string | null; n: number };
type Dir = "asc" | "desc";

export type ColumnMenuProps = {
  label: string;
  sort?: { state: Dir | null; onSort: (dir: Dir) => void };
  filter?: {
    kind: FilterKind;
    /** The current filter, raw (see col-filters.ts), or null. */
    value: string | null;
    /** For "list": the values to choose from, with counts. */
    loadValues?: () => Promise<Value[]>;
    onApply: (value: string | null) => void;
  };
};

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const input = "h-8 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 pointer-coarse:h-10";

/** A table header: click for sorting (A → Z, Z → A) and, where it makes sense, a filter on that column. */
export function ColumnMenu({ label, sort, filter }: ColumnMenuProps) {
  const [open, setOpen] = useState(false);
  const active = !!filter?.value;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn("group -mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-background/70 hover:text-foreground data-[state=open]:bg-background data-[state=open]:text-foreground",
            active && "text-primary")}
          title={active ? `${label}: ${describeFilter(filter.kind, filter.value!)}` : `Sort or filter by ${label.toLowerCase()}`}
        >
          {label}
          {sort && <SortIcon state={sort.state} />}
          {filter && <Filter className={cn("size-3", active ? "fill-current" : "opacity-40 group-hover:opacity-80")} />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="space-y-3 font-normal normal-case tracking-normal" onOpenAutoFocus={(e) => { if (!filter) e.preventDefault(); }}>
        {sort && (
          <div className="grid grid-cols-2 gap-1.5">
            {(["asc", "desc"] as const).map((d) => (
              <Button key={d} variant={sort.state === d ? "secondary" : "outline"} size="sm" onClick={() => { sort.onSort(d); setOpen(false); }}>
                {d === "asc" ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
                {sortLabel(filter?.kind, d)}
              </Button>
            ))}
          </div>
        )}
        {filter && <FilterForm label={label} {...filter} onDone={() => setOpen(false)} />}
      </PopoverContent>
    </Popover>
  );
}

function sortLabel(kind: FilterKind | undefined, d: Dir) {
  if (kind === "range") return d === "asc" ? "Smallest first" : "Largest first";
  if (kind === "date") return d === "asc" ? "Oldest first" : "Newest first";
  return d === "asc" ? "A → Z" : "Z → A";
}

function FilterForm({ label, kind, value, loadValues, onApply, onDone }: NonNullable<ColumnMenuProps["filter"]> & { label: string; onDone: () => void }) {
  const apply = (v: string | null) => { onApply(v); onDone(); };
  return (
    <div className="space-y-2 border-t pt-3 first:border-0 first:pt-0">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span>Filter {label.toLowerCase()}</span>
        {value && (
          <button type="button" onClick={() => apply(null)} className="inline-flex items-center gap-0.5 text-primary hover:underline">
            <X className="size-3" /> Clear filter
          </button>
        )}
      </div>
      {kind === "list" ? <ListFilter value={value} loadValues={loadValues} apply={apply} />
        : kind === "text" || kind === "code" || kind === "basket" ? <TextFilter kind={kind} value={value} apply={apply} />
        : <RangeFilter kind={kind} value={value} apply={apply} />}
    </div>
  );
}

function ListFilter({ value, loadValues, apply }: { value: string | null; loadValues?: () => Promise<Value[]>; apply: (v: string | null) => void }) {
  const [values, setValues] = useState<Value[] | null>(null);
  const [error, setError] = useState(false);
  const [find, setFind] = useState("");
  // Nothing ticked = no filter; a filter shows its values ticked.
  const [picked, setPicked] = useState<Set<string>>(() => new Set(value ? splitList(value) : []));
  useEffect(() => {
    let live = true;
    loadValues?.().then((v) => { if (live) setValues(v); }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [loadValues]);
  const shown = useMemo(() => {
    const all = (values ?? []).map((x) => ({ key: x.v ?? EMPTY_VALUE, label: x.v ?? "(empty)", n: x.n }));
    // Keep values that are ticked but no longer occur in the narrowed list, so they can be unticked.
    for (const k of picked) if (!all.some((a) => a.key === k)) all.push({ key: k, label: k, n: 0 });
    all.sort((a, b) => (a.key === EMPTY_VALUE ? 1 : b.key === EMPTY_VALUE ? -1 : collator.compare(a.label, b.label)));
    const f = find.trim().toLowerCase();
    return f ? all.filter((a) => a.label.toLowerCase().includes(f)) : all;
  }, [values, picked, find]);
  const toggle = (k: string) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <>
      <input className={input} placeholder="Find a value…" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find a value" />
      <div className="max-h-60 overflow-y-auto rounded-md border">
        {!values && !error && <p className="flex items-center gap-2 p-3 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Loading values…</p>}
        {error && <p className="p-3 text-xs text-red-600">Could not load the values.</p>}
        {values && shown.length === 0 && <p className="p-3 text-xs text-muted-foreground">No values.</p>}
        {shown.map((x) => (
          <label key={x.key} className="flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-sm hover:bg-muted pointer-coarse:py-2.5">
            <input type="checkbox" checked={picked.has(x.key)} onChange={() => toggle(x.key)} className="size-4 accent-[var(--primary)]" />
            <span className={cn("min-w-0 flex-1 truncate", x.key === EMPTY_VALUE && "italic text-muted-foreground")}>{x.label}</span>
            {x.n > 0 && <span className="text-xs tabular-nums text-muted-foreground">{x.n.toLocaleString("en")}</span>}
          </label>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="text-xs text-muted-foreground hover:text-foreground hover:underline" onClick={() => setPicked(new Set())}>Untick all</button>
        <Button size="sm" onClick={() => apply(picked.size ? [...picked].join("|") : null)}>
          {picked.size ? `Show ${picked.size} value${picked.size > 1 ? "s" : ""}` : "Show all"}
        </Button>
      </div>
    </>
  );
}

const HINT: Partial<Record<FilterKind, [string, string]>> = {
  text: ["Contains…", ""],
  code: ["L411, L412", "One or more numbers, separated by commas (or 14/W1/L411). Season and area filters narrow them."],
  basket: ["52532, 52540..52560", "One or more basket numbers, separated by commas, or a range with .."],
};

function TextFilter({ kind, value, apply }: { kind: FilterKind; value: string | null; apply: (v: string | null) => void }) {
  const [text, setText] = useState(value ?? "");
  const [placeholder, help] = HINT[kind] ?? HINT.text!;
  return (
    <form className="space-y-1.5" onSubmit={(e) => { e.preventDefault(); apply(text.trim() || null); }}>
      <div className="flex gap-1.5">
        <input className={input} autoFocus placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} aria-label={placeholder} />
        <Button size="sm" type="submit">Filter</Button>
      </div>
      {help && <p className="text-xs text-muted-foreground">{help}</p>}
    </form>
  );
}

function RangeFilter({ kind, value, apply }: { kind: FilterKind; value: string | null; apply: (v: string | null) => void }) {
  const [from0, to0] = value ? splitRange(value) : ["", ""];
  const [from, setFrom] = useState(from0);
  const [to, setTo] = useState(to0);
  const type = kind === "date" ? "date" : "number";
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); apply(from || to ? `${from}..${to}` : null); }}>
      <div className="grid grid-cols-2 gap-1.5">
        <label className="text-xs text-muted-foreground">From
          <input className={input} type={type} step="any" value={from} onChange={(e) => setFrom(e.target.value)} autoFocus />
        </label>
        <label className="text-xs text-muted-foreground">To
          <input className={input} type={type} step="any" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <div className="flex justify-end"><Button size="sm" type="submit">Filter</Button></div>
    </form>
  );
}

/**
 * Header of a column in a list page (/loci, /baskets…): sorting and filtering change the address,
 * like the search box, so a filtered list can be bookmarked and previous / next follows it.
 */
export function ServerColumnMenu({ label, list, col, sortKey, sortState, kind, value }: {
  label: string; list: string; col: string; sortKey?: string; sortState: Dir | null; kind?: FilterKind; value: string | null;
}) {
  const router = useRouter();
  const go = (change: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(window.location.search);
    change(p);
    p.delete("page");
    router.push(`${window.location.pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  };
  const loadValues = useMemo(() => async () => {
    const qs = new URLSearchParams(window.location.search);
    const r = await fetch(`/api/column-values?list=${list}&col=${encodeURIComponent(col)}&qs=${encodeURIComponent(qs.toString())}`);
    if (!r.ok) throw new Error("failed");
    return ((await r.json()).values ?? []) as Value[];
  }, [list, col]);
  return (
    <ColumnMenu
      label={label}
      sort={sortKey ? { state: sortState, onSort: (d) => go((p) => { p.set("sort", sortKey); p.set("dir", d); }) } : undefined}
      filter={kind ? {
        kind, value, loadValues,
        onApply: (v) => go((p) => { if (v) p.set(`f.${col}`, v); else p.delete(`f.${col}`); }),
      } : undefined}
    />
  );
}
