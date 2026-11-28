"use client";

import { useActionState } from "react";
import { addUser, type AddState } from "./actions";
import { ROLE_LABEL, ROLES } from "@/lib/permissions";

const input = "w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function AddUserForm() {
  const [state, action, pending] = useActionState<AddState, FormData>(addUser, null);
  const v = state?.values ?? { email: "", name: "", role: "viewer" };
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
      <label className="text-xs text-zinc-500">Google email
        <input name="email" type="email" defaultValue={v.email} required className={input} placeholder="name@gmail.com" />
      </label>
      <label className="text-xs text-zinc-500">Name
        <input name="name" defaultValue={v.name} required className={input} />
      </label>
      <label className="text-xs text-zinc-500">Role
        <select name="role" defaultValue={v.role} className={input}>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <button disabled={pending} className="rounded-md bg-zinc-900 px-4 py-1.5 text-sm text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
        {pending ? "Adding…" : "Add"}
      </button>
      {state?.error && <p role="alert" className="text-sm text-red-600 sm:col-span-4">{state.error}</p>}
      <ul className="text-xs text-zinc-500 sm:col-span-4">
        {ROLES.map((r) => <li key={r}>{ROLE_LABEL[r]}</li>)}
      </ul>
    </form>
  );
}
