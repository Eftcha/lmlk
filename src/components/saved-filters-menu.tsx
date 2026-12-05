"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Bookmark, Check, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteFilter, renameFilter, saveFilter, type SavedFilterResult } from "@/app/saved-filter-actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { normalizeQuery } from "@/lib/saved-filter-query";
import { cn } from "@/lib/utils";

type Saved = { id: string; name: string; query: string };

const input =
  "h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 pointer-coarse:h-10";

/** "Saved filters" next to Advanced filter: open, save, rename and delete the person's own filters for this list. */
export function SavedFiltersMenu({ list, path, filters }: { list: string; path: string; filters: Saved[] }) {
  const params = useSearchParams();
  const current = normalizeQuery(params.toString());
  const openNow = filters.find((f) => f.query === current);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (job: () => Promise<SavedFilterResult>, done: string, after?: () => void) =>
    start(async () => {
      let r: SavedFilterResult;
      try { r = await job(); } catch { r = { error: "Could not reach the server. Check the connection and try again." }; }
      if ("error" in r) toast.error(r.error);
      else { toast.success(done); after?.(); }
    });

  const save = () => {
    const n = name.trim();
    if (!n || !current) return;
    // Names are matched ignoring case (the table's collation), so "a1 fills" replaces "A1 fills" and keeps its name.
    const replaces = filters.find((f) => f.name.toLowerCase() === n.replace(/\s+/g, " ").toLowerCase());
    run(() => saveFilter(list, n, current), replaces ? `“${replaces.name}” updated` : `“${n}” saved`, () => setName(""));
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEditing(null); setConfirm(null); } }}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(buttonVariants({ variant: openNow ? "secondary" : "outline" }), "shadow-xs")}
          title="Your saved filters for this list: open one, or save the filter you have now">
          <Bookmark className="size-4" /> <span className="max-w-48 truncate">{openNow ? openNow.name : "Saved filters"}</span>
          {!openNow && filters.length > 0 && <span className="tabular-nums"> ({filters.length})</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-3">
        <div>
          <p className="font-medium">Saved filters</p>
          <p className="text-xs text-muted-foreground">Only you see the filters you save.</p>
        </div>

        {filters.length === 0 ? (
          <p className="text-xs text-muted-foreground">You have no saved filters on this list yet.</p>
        ) : (
          <ul className="-mx-1 max-h-72 space-y-0.5 overflow-y-auto">
            {filters.map((f) => (
              <li key={f.id} className="group flex items-center gap-1 rounded-md px-1 hover:bg-muted/60">
                {editing === f.id ? (
                  <RenameRow f={f} pending={pending} onCancel={() => setEditing(null)}
                    onSave={(n) => run(() => renameFilter(f.id, n), `Renamed to “${n.trim()}”`, () => setEditing(null))} />
                ) : confirm === f.id ? (
                  <>
                    <span className="min-w-0 flex-1 truncate py-1.5 text-sm">Delete “{f.name}”?</span>
                    <Button size="xs" variant="destructive" disabled={pending}
                      onClick={() => run(() => deleteFilter(f.id), `“${f.name}” deleted`, () => setConfirm(null))}>Delete</Button>
                    <Button size="xs" variant="ghost" onClick={() => setConfirm(null)}>Keep</Button>
                  </>
                ) : (
                  <>
                    <Link href={`${path}?${f.query}`} onClick={() => setOpen(false)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-sm pointer-coarse:py-2.5">
                      <Check className={cn("size-3.5 shrink-0", f.id === openNow?.id ? "text-primary" : "invisible")} />
                      <span className="truncate">{f.name}</span>
                    </Link>
                    <button type="button" title={`Rename “${f.name}”`} onClick={() => { setConfirm(null); setEditing(f.id); }}
                      className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground">
                      <Pencil className="size-3.5" />
                    </button>
                    <button type="button" title={`Delete “${f.name}”`} onClick={() => { setEditing(null); setConfirm(f.id); }}
                      className="rounded p-1 text-muted-foreground hover:bg-background hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-1.5 border-t pt-3">
          <p className="text-xs font-medium">Save the filter you have now</p>
          {current ? (
            <>
              <div className="flex gap-1.5">
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Name, e.g. Area W1 pottery"
                  aria-label="Name for the saved filter" className={input}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }} />
                <Button size="sm" onClick={save} disabled={pending || !name.trim()}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : "Save"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Keeps the search, season, area, column filters, advanced filter and sort. Saving under a name you already use replaces that filter.
              </p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Set a search, a filter or a sort first, then save it here.</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RenameRow({ f, pending, onSave, onCancel }: { f: Saved; pending: boolean; onSave: (n: string) => void; onCancel: () => void }) {
  const [n, setN] = useState(f.name);
  return (
    <div className="flex flex-1 items-center gap-1 py-1">
      <input autoFocus value={n} onChange={(e) => setN(e.target.value)} maxLength={120} aria-label={`New name for “${f.name}”`} className={input}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); if (n.trim()) onSave(n); }
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onCancel(); }
        }} />
      <Button size="xs" disabled={pending || !n.trim()} onClick={() => onSave(n)}>Save</Button>
      <Button size="xs" variant="ghost" onClick={onCancel}>Cancel</Button>
    </div>
  );
}
