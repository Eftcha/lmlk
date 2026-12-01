"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { saveRecord, type SaveState } from "@/app/actions";
import type { FieldDef } from "@/lib/entities";
import { FieldSections } from "@/components/field-inputs";

type Props = {
  entity: string;
  id: string;
  version: number;
  sections: [string, FieldDef[]][];
  initial: Record<string, string>;
  suggestions: Record<string, string[]>;
  cancelHref: string;
};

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

      <FieldSections sections={sections} values={values} errors={state?.fieldErrors} suggestions={suggestions} />

      <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur/90">
        <button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/85 disabled:opacity-50 pointer-coarse:py-3">
          {pending ? "Saving…" : "Save"}
        </button>
        <Link href={cancelHref} className="rounded-md border border-input px-4 py-2 text-sm">Cancel</Link>
      </div>
    </form>
  );
}
