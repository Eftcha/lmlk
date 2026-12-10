"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLES } from "@/lib/permissions";
import { setUserAccess, setUserAreas, setUserRole, type SaveResult } from "./actions";

const input = "rounded-md border border-input bg-card px-2 py-1 text-sm";

/**
 * One person's role, areas and access on the Team list. Each change is saved as soon as it is made (no Save button);
 * "Saved" or the reason it could not be saved pops up, and a refused change is undone on screen.
 */
const noop = () => () => {};

export function RowControls({ id, person, role: role0, active: active0, areas: areas0, allAreas, isMe }: {
  id: string; person: string; role: string; active: boolean; areas: string[]; allAreas: string[]; isMe: boolean;
}) {
  const [role, setRole] = useState(role0);
  const [active, setActive] = useState(active0);
  const [areas, setAreas] = useState(areas0);
  const queue = useRef<Promise<unknown>>(Promise.resolve()); // saves run one after another, in the order made
  const ready = useSyncExternalStore(noop, () => true, () => false); // greyed out until the page is ready, so no change is lost on a slow tablet

  const save = (run: () => Promise<SaveResult>, undo: () => void, what: string) => {
    queue.current = queue.current.then(async () => {
      const r = await run().catch(() => ({ ok: false, error: "No connection to the server. Try again." }) as SaveResult);
      if (r.ok) toast.success(`${what} saved`);
      else { undo(); toast.error(r.error); }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={role} disabled={isMe || !ready} className={input} aria-label={`Role of ${person}`}
        title={isMe ? "You cannot change your own role" : undefined}
        onChange={(e) => { const prev = role, next = e.target.value; setRole(next); save(() => setUserRole(id, next), () => setRole(prev), `Role of ${person}`); }}>
        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <AreaPicker ready={ready} person={person} allAreas={allAreas} areas={areas} isAdmin={role === "admin"}
        onChange={(next) => { const prev = areas; setAreas(next); save(() => setUserAreas(id, next), () => setAreas(prev), `Areas of ${person}`); }} />
      <label className="flex items-center gap-1 py-1 text-xs" title={isMe ? "You cannot switch off your own access" : undefined}>
        <input type="checkbox" checked={active} disabled={isMe || !ready}
          onChange={(e) => { const next = e.target.checked; setActive(next); save(() => setUserAccess(id, next), () => setActive(!next), `Access of ${person}`); }} />
        access
      </label>
    </div>
  );
}

/** A button showing the areas ("all areas", "S1, T2") that opens a window with a tick box per area; each tick saves. */
function AreaPicker({ ready, person, allAreas, areas, isAdmin, onChange }: {
  ready: boolean; person: string; allAreas: string[]; areas: string[]; isAdmin: boolean; onChange: (next: string[]) => void;
}) {
  const label = isAdmin || !areas.length ? "all areas" : areas.join(", ");
  const toggle = (a: string) => onChange(areas.includes(a) ? areas.filter((x) => x !== a) : [...areas, a].sort());
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" disabled={!ready} className={`${input} max-w-48 truncate text-left hover:bg-accent`}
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
            {" "}Each tick is saved right away.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {allAreas.map((a) => (
            <label key={a} className="flex items-center gap-1.5 rounded-md border border-input px-2 py-1.5 text-sm has-checked:border-primary has-checked:bg-primary/10 pointer-coarse:py-2.5">
              <input type="checkbox" checked={areas.includes(a)} onChange={() => toggle(a)} /> {a}
            </label>
          ))}
        </div>
        <button type="button" className="justify-self-start text-sm underline disabled:opacity-40" disabled={!areas.length} onClick={() => onChange([])}>
          Clear: all areas
        </button>
      </DialogContent>
    </Dialog>
  );
}
