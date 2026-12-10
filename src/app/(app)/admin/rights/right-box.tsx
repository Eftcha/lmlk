"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import type { Action } from "@/lib/permissions";
import { setRight } from "./actions";

/** One tick on the Role rights page: saved as soon as it changes (admins); read-only for everyone else. */
const noop = () => () => {};

export function RightBox({ role, entity, action, checked, label, editable, children }: {
  role: string; entity: string; action: Action; checked: boolean; label: string; editable: boolean; children: React.ReactNode;
}) {
  const [on, setOn] = useState(checked);
  const [pending, start] = useTransition();
  const ready = useSyncExternalStore(noop, () => true, () => false); // greyed out until the page is ready, so no tick is lost on a slow tablet
  const change = (next: boolean) => {
    setOn(next);
    start(async () => {
      const r = await setRight(role, entity, action, next).catch(() => ({ ok: false as const, error: "No connection to the server. Try again." }));
      if (r.ok) toast.success(`Saved: ${label.toLowerCase()} — ${next ? "yes" : "no"}`);
      else { setOn(!next); toast.error(r.error); }
    });
  };
  return (
    <label className="flex w-[4.5rem] items-center gap-1 text-xs pointer-coarse:py-1.5">
      <input type="checkbox" checked={on} disabled={!editable || pending || !ready} onChange={(e) => change(e.target.checked)}
        aria-label={label} className="pointer-coarse:size-5" />
      {children}
    </label>
  );
}
