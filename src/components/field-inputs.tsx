"use client";

import type { FieldDef } from "@/lib/entities";
import { STATUS_LABEL } from "@/lib/format";

const input =
  "w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm focus:border-ring focus:outline-none pointer-coarse:py-2.5";

/**
 * A record's fields as form inputs, in the same sections as on its page: used by the edit form and by the
 * new-record form, so creating a record looks like its card being filled in.
 */
export function FieldSections({ sections, values, errors = {}, suggestions = {} }: {
  sections: [string, FieldDef[]][];
  values: Record<string, string>;
  errors?: Record<string, string>;
  suggestions?: Record<string, string[]>;
}) {
  return (
    <>
      {sections.map(([name, fields]) => (
        <section key={name} className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{name}</h2>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((fd) => {
              const err = errors[fd.col];
              const wide = fd.wide || fd.type === "textarea";
              const v = values[fd.col] ?? "";
              const common = { id: fd.col, name: fd.col, defaultValue: v, "aria-invalid": err ? true : undefined, className: `${input} ${err ? "border-red-500" : ""}` };
              return (
                <div key={fd.col} className={wide ? "sm:col-span-2 lg:col-span-3" : ""}>
                  <label htmlFor={fd.col} className="mb-1 block text-xs text-muted-foreground">{fd.label}</label>
                  {fd.readOnly ? (
                    <div className="py-1.5 text-sm text-muted-foreground">{v || "—"}</div>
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
    </>
  );
}
