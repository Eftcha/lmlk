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
import { AddUserForm } from "./add-user-form";
import { RemoveButton } from "./remove-button";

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
const PLURAL: Record<string, string> = { admin: "admins", supervisor: "supervisors", registrar: "registrars", viewer: "viewers" };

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
  if (me.role !== "admin") return <p className="text-sm text-muted-foreground">Only admins can manage the team list.</p>;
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
  const active = team.filter((u) => u.is_active);
  const off = team.length - active.length;
  const byRole = ROLES.map((r) => [r, active.filter((u) => u.role === r).length] as const).filter(([, n]) => n);
  const limited = active.filter((u) => u.role !== "admin" && areasOf.has(String(u.id))).length;
  const msg = MSG[str(sp, "msg") ?? ""], err = ERR[str(sp, "err") ?? ""];
  const input = "rounded-md border border-input bg-card px-2 py-1 text-sm";
  return (
    <>
      {msg && <p className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-200">{msg}</p>}
      {err && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{err}</p>}
      <Section title="Summary">
        <p className="text-sm">
          {active.length} {active.length === 1 ? "person has" : "people have"} access: {byRole.map(([r, n]) => `${n} ${n === 1 ? r : PLURAL[r]}`).join(" · ") || "none"}.
          {off > 0 && <> {off} with access switched off.</>}
          {limited > 0 && <> {limited} limited to their own areas.</>}
          {removed.length > 0 && <> {removed.length} removed.</>}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          What each role may add, change and delete is set on the <Link href="/admin/rights" className="underline">Role rights</Link> page.
          Areas: leave all unticked to let someone work in every area; tick some to limit them to those (elsewhere they can only look). Admins are never limited.
        </p>
      </Section>
      <Section title="Add a team member">
        <AddUserForm />
      </Section>
      <Section title="Team list" aside={`${team.length}`}>
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="w-full min-w-max text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pl-4 pr-3 sm:pl-0">Name</th><th className="px-3">Google email</th><th className="px-3">Role, areas and access</th>
                <th className="px-3">Last sign-in</th><th className="px-3">Signed-in devices</th><th className="px-3"></th>
              </tr>
            </thead>
            <tbody>
              {team.map((u) => {
                const mine = areasOf.get(String(u.id)) ?? [];
                return (
                  <tr key={u.id} className={`border-b border-border align-top last:border-0 ${u.is_active ? "" : "text-muted-foreground"}`}>
                    <td className="py-2 pl-4 pr-3 sm:pl-0">{u.display_name}{u.id === me.id ? " (you)" : ""}</td>
                    <td className="px-3 py-2">{u.email}{!u.linked && <span className="ml-1 text-xs text-muted-foreground">(has not used Google sign-in yet)</span>}</td>
                    <td className="px-3 py-1">
                      <form action={updateUser} className="flex flex-wrap items-start gap-2">
                        <input type="hidden" name="id" value={u.id} />
                        <select name="role" defaultValue={u.role} className={input} aria-label={`Role of ${u.display_name}`}>
                          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                        <details className="relative">
                          <summary className={`${input} cursor-pointer list-none`} title="The areas this person may change records in">
                            {u.role === "admin" ? "all areas" : mine.length ? mine.join(", ") : "all areas"} ▾
                          </summary>
                          <div className="absolute z-20 mt-1 w-64 rounded-md border border-border bg-card p-2 shadow-md">
                            <p className="mb-1.5 text-xs text-muted-foreground">May change records only in the ticked areas. None ticked = all areas.{u.role === "admin" && " Admins are never limited."}</p>
                            <div className="grid grid-cols-4 gap-1">
                              {[...new Set([...allAreas, ...mine])].sort().map((a) => (
                                <label key={a} className="flex items-center gap-1 text-xs pointer-coarse:py-1">
                                  <input type="checkbox" name="area" value={a} defaultChecked={mine.includes(a)} /> {a}
                                </label>
                              ))}
                            </div>
                          </div>
                        </details>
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
                    <td className="px-3 py-2">{u.id !== me.id && <RemoveButton id={String(u.id)} name={String(u.display_name)} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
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
