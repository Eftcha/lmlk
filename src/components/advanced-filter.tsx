"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Loader2, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  advField, advFields, checklistContext, cleanSpec, MAX_CONDITIONS, MAX_REQUESTS, opsFor, parseSpec, serializeSpec,
  type AdvField, type Cond, type ListKey, type Request, type Spec,
} from "@/lib/adv-filter";
import { cn } from "@/lib/utils";

// The "Advanced filter" window of a list page: FileMaker-style find requests (see src/lib/adv-filter.ts).
// Applying it sets f.adv=… in the address, like a column filter.

type Value = { v: string | null; n: number };
const input = "h-9 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 pointer-coarse:h-11";
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** The list's other settings (search, season, area, column filters), without the advanced filter and paging. */
function otherSettings(): string {
  const p = new URLSearchParams(window.location.search);
  p.delete("f.adv");
  p.delete("page");
  return p.toString();
}

function newCond(list: ListKey, key?: string): Cond {
  const fields = advFields(list);
  const f = (key && fields.find((x) => x.key === key)) || fields.find((x) => x.key === "area") || fields[0];
  return [f.key, opsFor(f)[0].op];
}

export function AdvancedFilter({ list, value }: { list: ListKey; value: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Spec>([]);
  const [count, setCount] = useState<number | null | "error">(null);
  const active = cleanSpec(list, parseSpec(value));
  const nActive = active.reduce((n, r) => n + r.c.length, 0);

  const start = (o: boolean) => {
    if (o) { setDraft(active.length ? active : [{ c: [newCond(list)] }]); setCount(null); }
    setOpen(o);
  };
  const cleaned = useMemo(() => cleanSpec(list, draft), [list, draft]);
  const specText = cleaned.length ? serializeSpec(cleaned) : "";

  // Live count while the filter is built.
  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/adv-filter?list=${list}&qs=${encodeURIComponent(otherSettings())}&spec=${encodeURIComponent(specText)}`);
        const j = await r.json();
        if (live) setCount(r.ok ? Number(j.count) : "error");
      } catch { if (live) setCount("error"); }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [open, list, specText]);

  const go = (spec: string) => {
    const p = new URLSearchParams(window.location.search);
    if (spec) p.set("f.adv", spec); else p.delete("f.adv");
    p.delete("page");
    router.push(`${window.location.pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
    setOpen(false);
  };

  const setRequest = (i: number, r: Request | null) =>
    setDraft((d) => (r ? d.map((x, j) => (j === i ? r : x)) : d.filter((_, j) => j !== i)));
  const finds = draft.filter((r) => !r.omit).length;

  return (
    <Dialog open={open} onOpenChange={start}>
      <DialogTrigger asChild>
        <button type="button" className={cn(buttonVariants({ variant: nActive ? "secondary" : "outline" }), "shadow-xs")}
          title="Find records with several conditions: any field, several values, OR, omit">
          <SlidersHorizontal className="size-4" /> Advanced filter{nActive > 0 && <span className="tabular-nums"> ({nActive})</span>}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Advanced filter</DialogTitle>
          <DialogDescription>
            A request finds records that match all of its conditions. Several requests find records that match any of them;
            an omit request takes its records out. Search, season, area and column filters still apply.
          </DialogDescription>
        </DialogHeader>
        <form id="adv-filter" className="space-y-3" onSubmit={(e) => { e.preventDefault(); go(specText); }}>
          {draft.map((r, i) => (
            <div key={i}>
              {i > 0 && <p className="py-1 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">{r.omit ? "minus" : "or"}</p>}
              <RequestBox list={list} index={i} request={r} onChange={(x) => setRequest(i, x)} canRemove={draft.length > 1}
                contextOf={(j) => checklistContext(list, draft, i, j)} />
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={draft.length >= MAX_REQUESTS}
              onClick={() => setDraft((d) => { const at = d.filter((r) => !r.omit).length; return [...d.slice(0, at), { c: [newCond(list)] }, ...d.slice(at)]; })}>
              <Plus /> Or another request
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={draft.length >= MAX_REQUESTS || finds === 0}
              onClick={() => setDraft((d) => [...d, { omit: true, c: [newCond(list)] }])}>
              <Plus /> Omit records…
            </Button>
          </div>
        </form>
        {/* Stays in view while a long filter scrolls; an opaque background so rows do not show through. */}
        <DialogFooter className="sticky -bottom-4 z-10 items-center gap-2 sm:justify-between" style={{ backgroundColor: "color-mix(in oklch, var(--muted) 50%, var(--popover))" }}>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {count === null ? <span className="inline-flex items-center gap-1.5"><Loader2 className="size-3.5 animate-spin" /> Counting…</span>
              : count === "error" ? <span className="text-red-600">Could not count the records.</span>
              : <><span className="font-medium tabular-nums text-foreground">{count.toLocaleString("en")}</span> record{count === 1 ? "" : "s"} match</>}
          </p>
          <div className="flex flex-wrap gap-2">
            {value && <Button type="button" variant="ghost" onClick={() => go("")}>Remove filter</Button>}
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" form="adv-filter">Show records</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RequestBox({ list, index, request, onChange, canRemove, contextOf }: {
  list: ListKey; index: number; request: Request; onChange: (r: Request | null) => void; canRemove: boolean;
  /** What narrows the checklist of condition j (see checklistContext). */
  contextOf: (j: number) => string;
}) {
  const setCond = (i: number, c: Cond | null) =>
    onChange({ ...request, c: c ? request.c.map((x, j) => (j === i ? c : x)) : request.c.filter((_, j) => j !== i) });
  return (
    <fieldset className={cn("space-y-2 rounded-lg border p-3", request.omit && "border-dashed bg-muted/40")}>
      <legend className="sr-only">Request {index + 1}</legend>
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
        <span className={cn("uppercase tracking-wide", request.omit && "text-red-700 dark:text-red-400")}>
          {request.omit ? "Omit records where" : "Find records where"}
        </span>
        {canRemove && (
          <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 hover:text-foreground" title="Remove this request">
            <Trash2 className="size-3.5" /> Remove
          </button>
        )}
      </div>
      {request.c.map((c, i) => (
        <div key={i}>
          {i > 0 && <p className="pb-1 text-xs text-muted-foreground">and</p>}
          <CondRow list={list} cond={c} onChange={(x) => setCond(i, x)} canRemove={request.c.length > 1} context={contextOf(i)} />
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" disabled={request.c.length >= MAX_CONDITIONS}
        onClick={() => onChange({ ...request, c: [...request.c, newCond(list)] })}>
        <Plus /> And another condition
      </Button>
    </fieldset>
  );
}

function CondRow({ list, cond, onChange, canRemove, context }: {
  list: ListKey; cond: Cond; onChange: (c: Cond | null) => void; canRemove: boolean; context: string;
}) {
  const [fk, op, v] = cond;
  const fields = advFields(list);
  const f = advField(list, fk) ?? fields[0];
  const ops = opsFor(f);
  const def = ops.find((x) => x.op === op) ?? ops[0];
  const groups = fieldGroups(list);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-start gap-1.5">
        <select aria-label="Field" className={cn(input, "min-w-0 max-w-full flex-[1_1_12rem]")} value={f.key}
          onChange={(e) => onChange(newCond(list, e.target.value))}>
          {groups.map(([g, xs]) => (
            <optgroup key={g} label={g}>{xs.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</optgroup>
          ))}
        </select>
        <select aria-label="Condition" className={cn(input, "flex-[0_1_10rem]")} value={def.op}
          onChange={(e) => {
            const next = ops.find((x) => x.op === e.target.value)!;
            onChange(next.value === def.value ? [f.key, next.op, v] : [f.key, next.op]);
          }}>
          {ops.map((x) => <option key={x.op} value={x.op}>{x.label}</option>)}
        </select>
        {def.value === "one" && <OneValue field={f} value={typeof v === "string" ? v : ""} onChange={(x) => onChange([f.key, def.op, x])} />}
        {def.value === "two" && <TwoValues field={f} value={Array.isArray(v) ? v : ["", ""]} onChange={(x) => onChange([f.key, def.op, x])} />}
        {canRemove && (
          <button type="button" onClick={() => onChange(null)} className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-11"
            title="Remove this condition" aria-label="Remove this condition">
            <X className="size-4" />
          </button>
        )}
      </div>
      {def.value === "many" && <ManyValues key={f.key} list={list} field={f} context={context} value={Array.isArray(v) ? v : []} onChange={(x) => onChange([f.key, def.op, x])} />}
      {f.rel && <p className="text-xs text-muted-foreground">Matches when any of the related records does; “none of” / “does not contain” mean that none of them does.</p>}
    </div>
  );
}

/** The field menu: fields under their headings (Locus, Phasing, Its baskets…), in catalog order. */
function fieldGroups(list: ListKey): [string, AdvField[]][] {
  const m = new Map<string, AdvField[]>();
  for (const x of advFields(list)) m.set(x.group, [...(m.get(x.group) ?? []), x]);
  return [...m];
}

const PLACEHOLDER: Partial<Record<AdvField["type"], string>> = {
  code: "L411, L412 or 14/W1/L411", basket: "52532, 52540..52560", text: "Text…", list: "Text…",
};

function OneValue({ field, value, onChange }: { field: AdvField; value: string; onChange: (v: string) => void }) {
  const type = field.type === "date" ? "date" : field.type === "num" || field.numeric ? "number" : "text";
  return (
    <input aria-label="Value" className={cn(input, "min-w-0 flex-[1_1_10rem]")} type={type} step="any" value={value}
      placeholder={PLACEHOLDER[field.type]} onChange={(e) => onChange(e.target.value)} />
  );
}

function TwoValues({ field, value, onChange }: { field: AdvField; value: string[]; onChange: (v: string[]) => void }) {
  const type = field.type === "date" ? "date" : "number";
  const [a = "", b = ""] = value;
  return (
    <span className="flex min-w-0 flex-[1_1_14rem] items-center gap-1.5">
      <input aria-label="From" className={cn(input, "min-w-0 flex-1")} type={type} step="any" value={a} placeholder="from" onChange={(e) => onChange([e.target.value, b])} />
      <span className="text-xs text-muted-foreground">and</span>
      <input aria-label="To" className={cn(input, "min-w-0 flex-1")} type={type} step="any" value={b} placeholder="to" onChange={(e) => onChange([a, e.target.value])} />
    </span>
  );
}

/**
 * "is any of" / "is none of": ticked values as chips, and a checklist of the values with counts — only those still
 * possible under the filter's other conditions (`context`, see checklistContext), or every value in the list.
 */
function ManyValues({ list, field, value, context, onChange }: {
  list: ListKey; field: AdvField; value: string[]; context: string; onChange: (v: string[]) => void;
}) {
  const [openList, setOpenList] = useState(value.length === 0);
  const [showAll, setShowAll] = useState(false);
  const [values, setValues] = useState<Value[] | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [find, setFind] = useState("");
  const loaded = useRef(false), lastShowAll = useRef(showAll);
  const query = context !== "" && !showAll ? `&spec=${encodeURIComponent(context)}&at=0.0` : "";
  // Reloaded (debounced, like the live count) when the other conditions change; at once on "Show all values".
  useEffect(() => {
    if (!openList) return;
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/adv-filter?list=${list}&field=${encodeURIComponent(field.key)}&qs=${encodeURIComponent(otherSettings())}${query}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j) => { if (live) { setValues(j.values ?? []); setLoadedFor(query); setError(false); } })
        .catch(() => { if (live) setError(true); });
    }, loaded.current && lastShowAll.current === showAll ? 350 : 0);
    loaded.current = true;
    lastShowAll.current = showAll;
    return () => { live = false; clearTimeout(t); };
  }, [openList, list, field.key, query, showAll]);

  const picked = new Set(value);
  const toggle = (k: string) => onChange(picked.has(k) ? value.filter((x) => x !== k) : [...value, k]);
  // Ticked values that are no longer possible stay at the top, greyed with 0, so they can be unticked.
  const shown = useMemo(() => {
    const have = (values ?? []).filter((x) => x.v !== null).map((x) => ({ v: x.v!, n: x.n, gone: false }));
    if (!field.numeric) have.sort((a, b) => collator.compare(a.v, b.v));
    const gone = values ? value.filter((k) => !have.some((a) => a.v === k)).map((k) => ({ v: k, n: 0, gone: true })) : [];
    const q = find.trim().toLowerCase();
    const all = [...gone, ...have];
    return q ? all.filter((a) => a.v.toLowerCase().includes(q)) : all;
  }, [values, value, find, field.numeric]);
  const typed = find.trim();
  const updating = values !== null && loadedFor !== query && !error;
  const narrow = !!loadedFor; // the values on screen are narrowed (texts follow them, not the reload in progress)

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {value.map((x) => (
          <button key={x} type="button" onClick={() => toggle(x)} title="Remove this value"
            className="inline-flex items-center gap-1 rounded-full border bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground hover:border-ring">
            {x} <X className="size-3" />
          </button>
        ))}
        <button type="button" onClick={() => setOpenList((o) => !o)} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          {openList ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          {value.length ? "Change values" : "Choose values"}
        </button>
      </div>
      {openList && (
        <div className="space-y-1.5 rounded-md border p-2">
          <input className={cn(input, "h-8 w-full")} placeholder="Find a value…" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find a value"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (typed && !picked.has(typed)) { onChange([...value, typed]); setFind(""); } } }} />
          <div className="max-h-52 overflow-y-auto">
            {!values && !error && <p className="flex items-center gap-2 p-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Loading values…</p>}
            {error && <p className="p-2 text-xs text-red-600">Could not load the values. Type a value and press Enter.</p>}
            {values && shown.length === 0 && !typed && (
              <p className="p-2 text-xs text-muted-foreground">{narrow ? "No values in the records the other conditions leave." : "No values in this list."}</p>
            )}
            {shown.map((x) => (
              <label key={x.v} className={cn("flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted pointer-coarse:py-2.5", x.gone && "text-muted-foreground")}
                title={x.gone ? (narrow ? "No record that matches the other conditions has this value" : "No record in the list has this value") : undefined}>
                <input type="checkbox" checked={picked.has(x.v)} onChange={() => toggle(x.v)} className={cn("size-4 accent-[var(--primary)]", x.gone && "opacity-60")} />
                <span className="min-w-0 flex-1 truncate">{x.v}</span>
                {(x.n > 0 || x.gone) && <span className="text-xs tabular-nums text-muted-foreground">{x.n.toLocaleString("en")}</span>}
              </label>
            ))}
            {typed && !shown.some((x) => x.v.toLowerCase() === typed.toLowerCase()) && (
              <button type="button" className="w-full rounded px-2 py-1 text-left text-sm text-primary hover:bg-muted"
                onClick={() => { onChange([...value, typed]); setFind(""); }}>
                Add “{typed}”
              </button>
            )}
          </div>
          {(context || updating) && (
            <div className="flex items-center justify-between gap-2 border-t px-2 pt-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                {updating && <Loader2 className="size-3 animate-spin" />}
                {narrow ? "Values in the records that the other conditions leave" : "All values in the list"}
              </span>
              {context && (
                <button type="button" onClick={() => setShowAll((a) => !a)} className="font-medium text-primary hover:underline">
                  {showAll ? "Show only possible values" : "Show all values"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
