"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { addRelation, removeRelation } from "@/app/child-actions";
import { Button } from "@/components/ui/button";

const field = "rounded-md border border-input bg-card px-2 py-1.5 text-sm focus:border-ring focus:outline-none pointer-coarse:py-2.5";

/** Adding a stratigraphic relation: type of relation, the other locus or feature, and "uncertain". */
export function AddRelation({ kind, id, options }: { kind: "locus" | "feature"; id: string; options: [string, string][] }) {
  const [relation, setRelation] = useState(options[0]?.[0] ?? "above");
  const [target, setTarget] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const submit = () => start(async () => {
    const r = await addRelation(kind, id, relation, target, uncertain);
    if (r.ok) { toast.success("Relation added"); setTarget(""); setUncertain(false); setError(null); } else setError(r.error);
  });
  return (
    <form className="space-y-2 rounded-lg border border-dashed p-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">This {kind} is
          <select className={field} value={relation} onChange={(e) => setRelation(e.target.value)}>
            {options.map(([v, l]) => <option key={v} value={v}>{l.toLowerCase()}</option>)}
          </select>
        </label>
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-muted-foreground">Locus or feature
          <input className={field} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="L412, F506, 13/W1/L412 or text (bulk)" required />
        </label>
        <label className="flex items-center gap-1.5 pb-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={uncertain} onChange={(e) => setUncertain(e.target.checked)} /> uncertain (?)
        </label>
        <Button size="sm" type="submit" disabled={pending || !target.trim()}><Plus /> {pending ? "Adding…" : "Add"}</Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-muted-foreground">A number without season and area is taken from this {kind}&apos;s season and area.</p>
    </form>
  );
}

/** The × next to a relation recorded on this record. */
export function RemoveRelation({ kind, relationId, label }: { kind: "locus" | "feature"; relationId: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} title={`Remove “${label}”`} aria-label={`Remove ${label}`}
      onClick={() => { if (confirm(`Remove “${label}”?`)) start(async () => { const r = await removeRelation(kind, relationId); if (r.ok) toast.success("Relation removed"); else toast.error(r.error); }); }}
      className="ml-0.5 inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-red-600 disabled:opacity-40 pointer-coarse:size-8">
      <X className="size-3.5" />
    </button>
  );
}
