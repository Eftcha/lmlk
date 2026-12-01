"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import type { CreateState } from "@/app/create-actions";
import { FieldSections } from "@/components/field-inputs";
import type { FieldDef } from "@/lib/entities";

export type CreateField = {
  name: string;
  label: string;
  kind: "text" | "number" | "date" | "select" | "textarea" | "hidden";
  options?: { value: string; label: string }[];
  list?: string[]; // suggestions (datalist)
  help?: string;
  required?: boolean;
  wide?: boolean;
};

type Series = { key: string; label: string; from: number; to: number };

type Props = {
  action: (state: CreateState, form: FormData) => Promise<CreateState>;
  fields: CreateField[];
  initial: Record<string, string>;
  submitLabel: string;
  cancelHref: string;
  /** Objects: picking a material series fills in the next free serial number. */
  serials?: { used: number[]; series: readonly Series[] };
  /** The rest of the record, in the sections of its card, filled in on the same screen. */
  sections?: [string, FieldDef[]][];
  suggestions?: Record<string, string[]>;
  /** Heading of the identifying fields (number, season, area…). */
  identityTitle?: string;
};

const input =
  "w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm focus:border-ring focus:outline-none";

export function CreateForm({ action, fields, initial, submitLabel, cancelHref, serials, sections, suggestions, identityTitle }: Props) {
  const [state, formAction, pending] = useActionState<CreateState, FormData>(action, null);
  const values = state?.values ?? initial;
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!state?.error) return;
    const first = state.fieldErrors && Object.keys(state.fieldErrors)[0];
    const el = first ? (formRef.current?.elements.namedItem(first) as HTMLElement | null) : null;
    if (el) el.focus();
    else alertRef.current?.scrollIntoView({ block: "center" });
  }, [state]);

  function onSeries(key: string) {
    if (!serials) return;
    const s = serials.series.find((x) => x.key === key);
    const el = formRef.current?.elements.namedItem("serial_no") as HTMLInputElement | null;
    if (!s || !el) return;
    const used = new Set(serials.used);
    let n = s.from;
    while (used.has(n) && n <= s.to) n++;
    el.value = n <= s.to ? String(n) : "";
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {state?.error && (
        <div ref={alertRef} role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {state.error}{" "}
          {state.existing && <Link href={state.existing} className="font-medium underline">Open it</Link>}
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-border bg-card p-4 shadow-xs sm:grid-cols-2">
        {identityTitle && <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:col-span-2">{identityTitle}</h2>}
        {fields.map((f) => {
          if (f.kind === "hidden") return <input key={f.name} type="hidden" name={f.name} value={values[f.name] ?? ""} />;
          const err = state?.fieldErrors?.[f.name];
          const common = {
            id: f.name, name: f.name, defaultValue: values[f.name] ?? "", required: f.required,
            "aria-invalid": err ? true : undefined, className: `${input} ${err ? "border-red-500" : ""}`,
          };
          return (
            <div key={f.name} className={f.wide || f.kind === "textarea" ? "sm:col-span-2" : ""}>
              <label htmlFor={f.name} className="mb-1 block text-xs text-muted-foreground">
                {f.label}{f.required && <span className="text-red-600"> *</span>}
              </label>
              {f.kind === "select" ? (
                <select {...common} onChange={f.name === "series" ? (e) => onSeries(e.target.value) : undefined}>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.kind === "textarea" ? (
                <textarea {...common} rows={3} />
              ) : (
                <>
                  <input
                    {...common}
                    type={f.kind === "date" ? "date" : "text"}
                    inputMode={f.kind === "number" ? "decimal" : undefined}
                    list={f.list?.length ? `${f.name}-list` : undefined}
                    autoComplete="off"
                  />
                  {f.list?.length ? (
                    <datalist id={`${f.name}-list`}>{f.list.map((x) => <option key={x} value={x} />)}</datalist>
                  ) : null}
                </>
              )}
              {err ? <p className="mt-1 text-xs text-red-600">{err}</p> : f.help ? <p className="mt-1 text-xs text-muted-foreground">{f.help}</p> : null}
            </div>
          );
        })}
      </div>
      {sections && <FieldSections sections={sections} values={values} errors={state?.fieldErrors} suggestions={suggestions} />}
      <div className={sections ? "sticky bottom-0 z-10 -mx-4 flex gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur" : "flex gap-2"}>
        <button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/85 disabled:opacity-50 pointer-coarse:py-3">
          {pending ? "Creating…" : submitLabel}
        </button>
        <Link href={cancelHref} className="rounded-md border border-input px-4 py-2 text-sm">Cancel</Link>
      </div>
    </form>
  );
}
