"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Check, Loader2, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { saveField } from "@/app/actions";
import type { EntityKey, FieldDef } from "@/lib/entities";
import { STATUS_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

// Inline editing on record pages: click a value, change it, Enter. Each save goes through the
// same checks, history and overwrite protection as the full edit form (saveField).

type Ctx = { entity: EntityKey; id: string; version: React.RefObject<number> };
const EditCtx = createContext<Ctx | null>(null);

export function RecordEditProvider({ entity, id, version, children }: { entity: EntityKey; id: string; version: number; children: ReactNode }) {
  const ref = useRef(version);
  // A fresh page render brings the latest version from the server.
  useEffect(() => { ref.current = version; }, [version]);
  return <EditCtx.Provider value={{ entity, id, version: ref }}>{children}</EditCtx.Provider>;
}

const input =
  "w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 pointer-coarse:py-2.5";

function Editor({ fd, raw, onDone }: { fd: FieldDef; raw: string; onDone: () => void }) {
  const ctx = useContext(EditCtx)!;
  const router = useRouter();
  const [value, setValue] = useState(raw);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [list, setList] = useState<string[]>([]);
  const listId = useId();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement & HTMLSelectElement>(null);

  useEffect(() => {
    ref.current?.focus();
    if (fd.suggest) {
      fetch(`/api/suggest?entity=${ctx.entity}&col=${fd.col}`).then((r) => r.json()).then((d) => setList(d.values ?? [])).catch(() => {});
    }
  }, [ctx.entity, fd.col, fd.suggest]);

  const save = () => {
    if (value === raw) return onDone();
    startTransition(async () => {
      const r = await saveField(ctx.entity, ctx.id, ctx.version.current, fd.col, value);
      if (r.ok) {
        ctx.version.current = r.version;
        if (r.changed) toast.success(`${fd.label} saved`);
        onDone();
        router.refresh();
      } else if (r.conflict) {
        toast.error(r.error, { action: { label: "Reload", onClick: () => router.refresh() } });
        setError(r.error);
      } else {
        setError(r.error);
      }
    });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onDone(); }
    if (e.key === "Enter" && (fd.type !== "textarea" || e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
  };
  const common = { ref, value, onKeyDown: onKey, disabled: pending, "aria-invalid": error ? true : undefined, "aria-label": fd.label,
    className: cn(input, error && "border-destructive") };

  return (
    <div className="space-y-1.5">
      {fd.type === "textarea" ? (
        <textarea {...common} rows={Math.min(12, Math.max(3, value.split("\n").length + 1))} onChange={(e) => setValue(e.target.value)} />
      ) : fd.type === "bool" ? (
        <select {...common} onChange={(e) => setValue(e.target.value)}>
          <option value="">—</option><option value="1">Yes</option><option value="0">No</option>
        </select>
      ) : fd.type === "status" ? (
        <select {...common} onChange={(e) => setValue(e.target.value)}>
          <option value="">—</option>
          {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{k}  {l}</option>)}
          {raw && !STATUS_LABEL[raw] && <option value={raw}>{raw} (as entered in FileMaker)</option>}
        </select>
      ) : (
        <>
          <input {...common} type={fd.type === "date" ? "date" : "text"} inputMode={fd.type === "decimal" ? "decimal" : fd.type === "int" ? "numeric" : undefined}
            maxLength={fd.max} list={list.length ? listId : undefined} autoComplete="off" onChange={(e) => setValue(e.target.value)} />
          {list.length > 0 && <datalist id={listId}>{list.map((x) => <option key={x} value={x} />)}</datalist>}
        </>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={save} disabled={pending}
          className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/85 disabled:opacity-60 pointer-coarse:h-10">
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Save
        </button>
        <button type="button" onClick={onDone} disabled={pending}
          className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted pointer-coarse:h-10">
          <X className="size-3.5" /> Cancel
        </button>
        <span className="ml-auto hidden text-[11px] text-muted-foreground sm:inline">
          {fd.type === "textarea" ? "Ctrl+Enter to save" : "Enter to save"} · Esc to cancel
        </span>
      </div>
    </div>
  );
}

/** A value that turns into an editor when clicked. `children` is the normal display (with links). */
export function EditableField({ fd, raw, children }: { fd: FieldDef; raw: string; children: ReactNode }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <Editor fd={fd} raw={raw} onDone={() => setEditing(false)} />;
  return (
    <div
      role="button"
      tabIndex={0}
      title={`Click to edit ${fd.label.toLowerCase()}`}
      onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) setEditing(true); }}
      onKeyDown={(e) => { if (e.key === "Enter" && !(e.target as HTMLElement).closest("a")) setEditing(true); }}
      className="group -mx-1.5 -my-1 cursor-text rounded-md px-1.5 py-1 outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="float-right ml-2 opacity-0 transition-opacity group-hover:opacity-60 group-focus-visible:opacity-60">
        <Pencil className="size-3.5" />
      </span>
      {children}
    </div>
  );
}

/** Empty fields, offered as small "+ Field" buttons so the record stays uncluttered. */
export function EmptyFields({ fields }: { fields: FieldDef[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const current = fields.find((f) => f.col === open);
  return (
    <div className="space-y-2">
      {current && (
        <div>
          <div className="mb-1 text-xs font-medium text-muted-foreground">{current.label}</div>
          <Editor fd={current} raw="" onDone={() => setOpen(null)} />
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {fields.filter((f) => f.col !== open).map((f) => (
          <button key={f.col} type="button" onClick={() => setOpen(f.col)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:border-ring hover:text-foreground pointer-coarse:py-1.5">
            <Plus className="size-3" /> {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}
