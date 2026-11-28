import { Suspense } from "react";
import type { Metadata } from "next";
import type { RowDataPacket } from "mysql2/promise";
import { PageHeader, Section, Skeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLES } from "@/lib/permissions";
import { str, type SP } from "@/lib/params";
import { signOutEverywhere, updateUser } from "./actions";
import { AddUserForm } from "./add-user-form";

export const metadata: Metadata = { title: "Team" };

const MSG: Record<string, string> = { added: "Added. They can sign in with that Google account now.", saved: "Saved.", signed_out: "Signed out on all devices." };
const ERR: Record<string, string> = { self: "You cannot remove your own admin role or switch off your own access.", role: "Unknown role." };

export default function Page({ searchParams }: PageProps<"/admin/users">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Team" />
      <Suspense fallback={<Skeleton />}>
        <Users searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Users({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireUser();
  if (me.role !== "admin") return <p className="text-sm text-zinc-500">Only admins can manage the team list.</p>;
  const sp = await searchParams;
  const [users] = await db().query<RowDataPacket[]>(
    `SELECT u.id, u.email, u.display_name, u.role, u.is_active, u.google_sub IS NOT NULL linked, u.last_login_at,
            (SELECT COUNT(*) FROM user_session s WHERE s.user_id = u.id AND s.expires_at > CURRENT_TIMESTAMP(3)) sessions
       FROM app_user u ORDER BY u.is_active DESC, FIELD(u.role, 'admin', 'supervisor', 'registrar', 'viewer'), u.display_name`);
  const msg = MSG[str(sp, "msg") ?? ""], err = ERR[str(sp, "err") ?? ""];
  const input = "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950";
  return (
    <>
      {msg && <p className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-200">{msg}</p>}
      {err && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{err}</p>}
      <Section title="Add a team member">
        <AddUserForm />
      </Section>
      <Section title="Team list" aside={`${users.length}`}>
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="w-full min-w-max text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pl-4 pr-3 sm:pl-0">Name</th><th className="px-3">Google email</th><th className="px-3">Role and access</th>
                <th className="px-3">Last sign-in</th><th className="px-3">Signed-in devices</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={`border-b border-zinc-100 last:border-0 dark:border-zinc-900 ${u.is_active ? "" : "text-zinc-400"}`}>
                  <td className="py-2 pl-4 pr-3 sm:pl-0">{u.display_name}{u.id === me.id ? " (you)" : ""}</td>
                  <td className="px-3">{u.email}{!u.linked && <span className="ml-1 text-xs text-zinc-500">(has not used Google sign-in yet)</span>}</td>
                  <td className="px-3">
                    <form action={updateUser} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className={input} aria-label={`Role of ${u.display_name}`}>
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                      <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="active" defaultChecked={!!u.is_active} /> access</label>
                      <button className="rounded-md border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700">Save</button>
                    </form>
                  </td>
                  <td className="px-3 text-zinc-500">{u.last_login_at ? String(u.last_login_at).slice(0, 16) : "—"}</td>
                  <td className="px-3">
                    {Number(u.sessions) > 0 ? (
                      <form action={signOutEverywhere} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={u.id} />
                        <span>{String(u.sessions)}</span>
                        <button className="text-xs text-red-700 underline dark:text-red-400">sign out everywhere</button>
                      </form>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
