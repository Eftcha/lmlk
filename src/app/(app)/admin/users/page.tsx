import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import type { RowDataPacket } from "mysql2/promise";
import { PageHeader, Section, Skeleton } from "@/components/app-ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLES } from "@/lib/permissions";
import { str, type SP } from "@/lib/params";
import { restoreUser, signOutEverywhere, updateUser } from "./actions";
import { AddUserButton } from "./add-user-form";
import { RemoveButton } from "./remove-button";
import { AreaPicker } from "./area-picker";

export const metadata: Metadata = { title: "Team" };

const MSG: Record<string, string> = {
  added: "Added. They can sign in with that Google account now.", saved: "Saved.", signed_out: "Signed out on all devices.",
  deleted: "Removed. They had never entered or changed anything, so they were deleted completely.",
  removed: "Removed. They can no longer sign in. They are in the Removed list below, so History keeps their name.",
  restored: "Back on the team list, with access still off. Tick “access” and save when they need it.",
};
const ERR: Record<string, string> = {
  self: "You cannot remove your own admin role or switch off your own access.", self_remove: "You cannot remove yourself.",
  role: "Unknown role.", gone: "That person is no longer on the team list.",
};

export default function Page({ searchParams }: PageProps<"/admin/users">) {
  return (
    <div className="space-y-4">
      <Suspense fallback={<><PageHeader title="Team" /><Skeleton /></>}>
        <Users searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Users({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireUser();
  if (me.role !== "admin") return <><PageHeader title="Team" /><p className="text-sm text-muted-foreground">Only admins can manage the team list.</p></>;
  const sp = await searchParams;
  const [[users], [areaRows], [userAreas]] = await Promise.all([
    db().query<RowDataPacket[]>(
      `SELECT u.id, u.email, u.display_name, u.role, u.is_active, u.removed_at, u.google_sub IS NOT NULL linked, u.last_login_at,
              (SELECT COUNT(*) FROM user_session s WHERE s.user_id = u.id AND s.expires_at > CURRENT_TIMESTAMP(3)) sessions
         FROM app_user u ORDER BY u.is_active DESC, FIELD(u.role, 'admin', 'supervisor', 'registrar', 'viewer'), u.display_name`),
    db().query<RowDataPacket[]>("SELECT code FROM area WHERE is_active ORDER BY code"),
    db().query<RowDataPacket[]>("SELECT user_id, area_code FROM user_area ORDER BY area_code"),
  ]);
  const allAreas = areaRows.map((a) => String(a.code));
  const areasOf = new Map<string, string[]>();
  for (const r of userAreas) areasOf.set(String(r.user_id), [...(areasOf.get(String(r.user_id)) ?? []), String(r.area_code)]);
  const team = users.filter((u) => !u.removed_at), removed = users.filter((u) => u.removed_at);
  const msg = MSG[str(sp, "msg") ?? ""], err = ERR[str(sp, "err") ?? ""];
  const input = "rounded-md border border-input bg-card px-2 py-1 text-sm";
  return (
    <>
      {msg && <p className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-200">{msg}</p>}
      {err && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{err}</p>}
      <PageHeader title="Team" actions={<AddUserButton />}>
        <span className="text-muted-foreground">{team.length} {team.length === 1 ? "person" : "people"} on the team list. What each role may do is on <Link href="/admin/rights" className="underline">Role rights</Link>.</span>
      </PageHeader>
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3">Name</th><th className="px-3">Google email</th><th className="px-3">Role, areas and access</th>
                <th className="px-3">Last sign-in</th><th className="px-3">Signed-in devices</th><th className="pl-3"></th>
              </tr>
            </thead>
            <tbody>
              {team.map((u) => {
                const mine = areasOf.get(String(u.id)) ?? [];
                return (
                  <tr key={u.id} className={`border-b border-border align-top last:border-0 ${u.is_active ? "" : "text-muted-foreground"}`}>
                    <td className="py-2 pr-3">{u.display_name}{u.id === me.id ? " (you)" : ""}</td>
                    <td className="px-3 py-2">{u.email}{!u.linked && <span className="block text-xs text-muted-foreground">has not used Google sign-in yet</span>}</td>
                    <td className="px-3 py-1">
                      <form action={updateUser} className="flex flex-wrap items-start gap-2">
                        <input type="hidden" name="id" value={u.id} />
                        <select name="role" defaultValue={u.role} className={input} aria-label={`Role of ${u.display_name}`}>
                          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                        <AreaPicker person={String(u.display_name)} areas={[...new Set([...allAreas, ...mine])].sort()} initial={mine} isAdmin={u.role === "admin"} />
                        <label className="flex items-center gap-1 py-1 text-xs"><input type="checkbox" name="active" defaultChecked={!!u.is_active} /> access</label>
                        <button className="rounded-md border border-input px-2 py-1 text-xs">Save</button>
                      </form>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{u.last_login_at ? String(u.last_login_at).slice(0, 16) : "—"}</td>
                    <td className="px-3 py-2">
                      {Number(u.sessions) > 0 ? (
                        <form action={signOutEverywhere} className="flex items-center gap-2">
                          <input type="hidden" name="id" value={u.id} />
                          <span>{String(u.sessions)}</span>
                          <button className="text-xs text-red-700 underline dark:text-red-400">sign out everywhere</button>
                        </form>
                      ) : "—"}
                    </td>
                    <td className="py-2 pl-3 text-right">{u.id !== me.id && <RemoveButton id={String(u.id)} name={String(u.display_name)} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
      </div>
      {removed.length > 0 && (
        <Section title="Removed" aside={`${removed.length}`}>
          <p className="mb-2 text-sm text-muted-foreground">They cannot sign in. They are kept because their name is on edits in History.</p>
          <ul className="divide-y divide-border text-sm">
            {removed.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
                <span>{u.display_name}</span>
                <span className="text-muted-foreground">{u.email} · was {u.role} · removed {String(u.removed_at).slice(0, 10)}</span>
                <form action={restoreUser} className="ml-auto">
                  <input type="hidden" name="id" value={u.id} />
                  <button className="text-xs underline pointer-coarse:py-2">Bring back</button>
                </form>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
