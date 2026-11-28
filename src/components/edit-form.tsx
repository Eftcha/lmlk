"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { saveRecord, type SaveState } from "@/app/actions";
import type { FieldDef } from "@/lib/entities";
import { STATUS_LABEL } from "@/lib/format";

type Props = {
  entity: string;
  id: string;
  version: number;
  sections: [string, FieldDef[]][];
  initial: Record<string, string>;
  suggestions: Record<string, string[]>;
  cancelHref: string;
};

const input =
  "w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950";

export function EditForm({ entity, id, version, sections, initial, suggestions, cancelHref }: Props) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveRecord, null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  // Bring the problem into view: the first field with an error, or the message at the top.
  useEffect(() => {
    if (!state?.error) return;
    const first = state.fieldErrors && Object.keys(state.fieldErrors)[0];
    const el = first ? document.getElementById(first) : null;
    if (el) {
      el.scrollIntoView({ block: "center" });
      el.focus();
    } else alertRef.current?.scrollIntoView({ block: "center" });
  }, [state]);
  // After a failed save React resets the form to its default values, so the defaults
  // are what the user typed; nothing they entered is lost.
  const values = state?.values ?? initial;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="_entity" value={entity} />
      <input type="hidden" name="_id" value={id} />
      <input type="hidden" name="_version" value={version} />

      {state?.error && (
        <p ref={alertRef} role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {state.error}
        </p>
      )}

      {sections.map(([name, fields]) => (
        <section key={name} className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">{name}</h2>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((fd) => {
              const err = state?.fieldErrors?.[fd.col];
              const wide = fd.wide || fd.type === "textarea";
              const v = values[fd.col] ?? "";
              const common = { id: fd.col, name: fd.col, defaultValue: v, "aria-invalid": err ? true : undefined, className: `${input} ${err ? "border-red-500" : ""}` };
              return (
                <div key={fd.col} className={wide ? "sm:col-span-2 lg:col-span-3" : ""}>
                  <label htmlFor={fd.col} className="mb-1 block text-xs text-zinc-500">{fd.label}</label>
                  {fd.readOnly ? (
                    <div className="py-1.5 text-sm text-zinc-500">{v || "—"}</div>
                  ) : fd.type === "textarea" ? (
                    <textarea {...common} rows={Math.min(14, Math.max(3, Math.ceil(v.length / 90) + v.split("\n").length))} />
                  ) : fd.type === "bool" ? (
                    <select {...common}>
                      <option value="">—</option>
                      <option value="1">Yes</option>
                      <option value="0">No</option>
                    </select>
                  ) : fd.type === "status" ? (
                    <select {...common}>
                      <option value="">—</option>
                      {Object.entries(STATUS_LABEL).map(([k, label]) => (
                        <option key={k} value={k}>{k}  {label}</option>
                      ))}
                      {v && !STATUS_LABEL[v] && <option value={v}>{v} (as entered in FileMaker)</option>}
                    </select>
                  ) : fd.type === "date" ? (
                    <input type="date" {...common} />
                  ) : (
                    <>
                      <input
                        type="text"
                        inputMode={fd.type === "decimal" ? "decimal" : fd.type === "int" ? "numeric" : undefined}
                        maxLength={fd.max}
                        list={suggestions[fd.col]?.length ? `${fd.col}-list` : undefined}
                        autoComplete="off"
                        {...common}
                      />
                      {suggestions[fd.col]?.length ? (
                        <datalist id={`${fd.col}-list`}>
                          {suggestions[fd.col].map((s) => <option key={s} value={s} />)}
                        </datalist>
                      ) : null}
                    </>
                  )}
                  {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-zinc-200 bg-zinc-50/95 px-4 py-3 backdrop-blur dark:border-zinc-800 dark:bg-black/90">
        <button disabled={pending} className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
          {pending ? "Saving…" : "Save"}
        </button>
        <Link href={cancelHref} className="rounded-md border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700">Cancel</Link>
      </div>
    </form>
  );
}
