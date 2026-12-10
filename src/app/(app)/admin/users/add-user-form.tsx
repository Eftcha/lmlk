"use client";

import Link from "next/link";
import { useActionState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { addUser, type AddState } from "./actions";
import { ROLE_LABEL, ROLES } from "@/lib/permissions";

const input = "w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm";

/** "Add a team member": a button that opens the form. On success the page reloads with the new person in the list. */
export function AddUserButton() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button><UserPlus /> Add a team member</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a team member</DialogTitle>
          <DialogDescription>They sign in with this Google account; no password needed.</DialogDescription>
        </DialogHeader>
        <AddUserForm />
      </DialogContent>
    </Dialog>
  );
}

function AddUserForm() {
  const [state, action, pending] = useActionState<AddState, FormData>(addUser, null);
  const v = state?.values ?? { email: "", name: "", role: "viewer" };
  return (
    <form action={action} className="grid gap-3">
      <label className="text-xs text-muted-foreground">Google email
        <input name="email" type="email" defaultValue={v.email} required autoFocus className={input} placeholder="name@gmail.com" />
      </label>
      <label className="text-xs text-muted-foreground">Name
        <input name="name" defaultValue={v.name} required className={input} />
      </label>
      <label className="text-xs text-muted-foreground">Role
        <select name="role" defaultValue={v.role} className={input}>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <ul className="text-xs text-muted-foreground">
        {ROLES.map((r) => <li key={r}>{ROLE_LABEL[r]}</li>)}
        <li>The exact rights of each role are on the <Link href="/admin/rights" className="underline">Role rights</Link> page.</li>
      </ul>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <Button type="submit" disabled={pending} className="justify-self-end pointer-coarse:py-3">{pending ? "Adding…" : "Add"}</Button>
    </form>
  );
}
