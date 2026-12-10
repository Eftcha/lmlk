"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/**
 * A person's areas on the Team page: a button showing them ("all areas", "S1, T2") that opens a window with a tick
 * box per area. "Save" there saves the whole row (role, areas, access) right away. The chosen areas travel with the
 * row's form as hidden fields, so the row's own Save button keeps them too.
 */
export function AreaPicker({ person, areas, initial, isAdmin }: { person: string; areas: string[]; initial: string[]; isAdmin: boolean }) {
  const [chosen, setChosen] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [open, setOpen] = useState(false);
  const [submits, setSubmits] = useState(0); // each Save in the window submits the row once
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (submits) anchor.current?.closest("form")?.requestSubmit();
  }, [submits]);

  const toggle = (a: string) => setDraft((d) => (d.includes(a) ? d.filter((x) => x !== a) : [...d, a].sort()));
  const label = isAdmin || !chosen.length ? "all areas" : chosen.join(", ");

  return (
    <>
      <span ref={anchor} hidden>{chosen.map((a) => <input key={a} type="hidden" name="area" value={a} />)}</span>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setDraft(chosen); }}>
        <DialogTrigger asChild>
          <button type="button" className="max-w-48 truncate rounded-md border border-input bg-card px-2 py-1 text-left text-sm hover:bg-accent"
            title={`Areas ${person} may change records in: ${label}`} aria-label={`Areas of ${person}: ${label}`}>
            {label} ▾
          </button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Areas for {person}</DialogTitle>
            <DialogDescription>
              {isAdmin
                ? "Admins may always change records in every area. Ticks here apply only if their role changes."
                : "They may change records only in the ticked areas; elsewhere they can only look. None ticked = all areas."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {areas.map((a) => (
              <label key={a} className="flex items-center gap-1.5 rounded-md border border-input px-2 py-1.5 text-sm has-checked:border-primary has-checked:bg-primary/10 pointer-coarse:py-2.5">
                <input type="checkbox" checked={draft.includes(a)} onChange={() => toggle(a)} /> {a}
              </label>
            ))}
          </div>
          <DialogFooter className="items-center sm:justify-between">
            <button type="button" className="text-sm underline disabled:opacity-40" disabled={!draft.length} onClick={() => setDraft([])}>
              Clear: all areas
            </button>
            <Button type="button" onClick={() => { setChosen(draft); setOpen(false); setSubmits((n) => n + 1); }}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
