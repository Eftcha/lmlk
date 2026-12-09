"use client";

import Link from "next/link";
import { useActionState } from "react";
import { addUser, type AddState } from "./actions";
import { ROLE_LABEL, ROLES } from "@/lib/permissions";

const input = "w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm";

export function AddUserForm() {
  const [state, action, pending] = useActionState<AddState, FormData>(addUser, null);
  const v = state?.values ?? { email: "", name: "", role: "viewer" };
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
      <label className="text-xs text-muted-foreground">Google email
        <input name="email" type="email" defaultValue={v.email} required className={input} placeholder="name@gmail.com" />
      </label>
      <label className="text-xs text-muted-foreground">Name
        <input name="name" defaultValue={v.name} required className={input} />
      </label>
      <label className="text-xs text-muted-foreground">Role
        <select name="role" defaultValue={v.role} className={input}>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <button disabled={pending} className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/85 disabled:opacity-50 pointer-coarse:py-3">
        {pending ? "Adding…" : "Add"}
      </button>
      {state?.error && <p role="alert" className="text-sm text-red-600 sm:col-span-4">{state.error}</p>}
      <ul className="text-xs text-muted-foreground sm:col-span-4">
        {ROLES.map((r) => <li key={r}>{ROLE_LABEL[r]}</li>)}
        <li>The exact rights of each role are on the <Link href="/admin/rights" className="underline">Role rights</Link> page.</li>
      </ul>
    </form>
  );
}
