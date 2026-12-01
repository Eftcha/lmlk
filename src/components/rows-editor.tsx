"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ChildResult } from "@/app/child-actions";
import { Button } from "@/components/ui/button";

export type RowsColumn = { key: string; label: string; numeric?: boolean; list?: string[]; placeholder?: string; className?: string; options?: [string, string][] };
type Rows = Record<string, string>[];

const input = "w-full rounded-md border border-input bg-card px-2 py-1.5 text-sm focus:border-ring focus:outline-none pointer-coarse:py-2.5";

/**
 * A small list that belongs to the record (pottery reading, elevations): shown as a table; "Edit" turns it into
 * rows of inputs with "+ Add row" and a bin per row, saved together.
 */
export function RowsEditor({ columns, rows, save, canEdit, emptyRow, children, addLabel = "Add row" }: {
  columns: RowsColumn[];
  rows: Rows;
  save: (rows: Rows) => Promise<ChildResult>;
  canEdit: boolean;
  emptyRow: Record<string, string>;
  /** The table as shown when not editing. */
  children: ReactNode;
  addLabel?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Rows>(rows);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const begin = () => { setDraft(rows.length ? rows.map((r) => ({ ...r })) : [{ ...emptyRow }]); setError(null); setEditing(true); };
  const set = (i: number, key: string, v: string) => setDraft((d) => d.map((r, j) => (j === i ? { ...r, [key]: v } : r)));
  const submit = () => start(async () => {
    const r = await save(draft);
    if (r.ok) { toast.success("Saved"); setEditing(false); } else setError(r.error);
  });

  if (!editing) {
    return (
      <div className="space-y-3">
        {children}
        {canEdit && <Button variant="outline" size="sm" onClick={begin}><Pencil /> {rows.length ? "Edit" : addLabel}</Button>}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="w-8 px-2 py-1.5">#</th>
              {columns.map((c) => <th key={c.key} className={`px-2 py-1.5 font-medium ${c.className ?? ""}`}>{c.label}</th>)}
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {draft.map((r, i) => (
              <tr key={i}>
                <td className="px-2 py-1 text-xs text-muted-foreground">{i + 1}</td>
                {columns.map((c) => (
                  <td key={c.key} className={`px-2 py-1 ${c.className ?? ""}`}>
                    {c.options ? (
                      <select className={input} value={r[c.key] ?? ""} onChange={(e) => set(i, c.key, e.target.value)} aria-label={`${c.label}, row ${i + 1}`}>
                        {c.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    ) : (
                      <input className={input} value={r[c.key] ?? ""} onChange={(e) => set(i, c.key, e.target.value)} placeholder={c.placeholder}
                        inputMode={c.numeric ? "decimal" : undefined} list={c.list?.length ? `rows-${c.key}` : undefined} aria-label={`${c.label}, row ${i + 1}`}
                        autoFocus={i === draft.length - 1 && c === columns[0] && !r[c.key]} />
                    )}
                  </td>
                ))}
                <td className="px-1 py-1">
                  <button type="button" onClick={() => setDraft((d) => d.filter((_, j) => j !== i))} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-red-600" aria-label={`Remove row ${i + 1}`} title="Remove this row">
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {columns.filter((c) => c.list?.length).map((c) => (
          <datalist key={c.key} id={`rows-${c.key}`}>{c.list!.map((x) => <option key={x} value={x} />)}</datalist>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setDraft((d) => [...d, { ...emptyRow }])}><Plus /> {addLabel}</Button>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={pending}>Cancel</Button>
        <Button size="sm" onClick={submit} disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
      </div>
    </div>
  );
}
