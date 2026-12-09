import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import type { RowDataPacket } from "mysql2/promise";
import { PageHeader, Section, Skeleton } from "@/components/app-ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ACTION_LABEL, DELETABLE, ENTITY_LABEL, ENTITY_ORDER, type Action } from "@/lib/permissions";
import { str, type SP } from "@/lib/params";
import { saveRights } from "./actions";
import { EDITABLE_ROLES } from "./roles";

export const metadata: Metadata = { title: "Role rights" };

const ACTIONS: Action[] = ["create", "edit", "delete"];
const ROLE_TITLE = { supervisor: "Supervisor", registrar: "Registrar", viewer: "Viewer" } as const;

export default function Page({ searchParams }: PageProps<"/admin/rights">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Role rights">
        <span className="text-muted-foreground">What each role may add, change and delete. Everyone who is signed in can see every record.</span>
      </PageHeader>
      <Suspense fallback={<Skeleton />}>
        <Rights searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Rights({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const isAdmin = me.role === "admin";
  const [rows] = await db().query<RowDataPacket[]>("SELECT role, entity, action FROM role_permission");
  const has = new Set(rows.map((r) => `${r.role}:${r.entity}:${r.action}`));
  const saved = str(sp, "msg") === "saved";
  const grid = (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-max text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th className="py-2 pl-4 pr-3 sm:pl-0">Records</th>
            {EDITABLE_ROLES.map((r) => <th key={r} className="px-3">{ROLE_TITLE[r]}</th>)}
            <th className="px-3">Admin</th>
          </tr>
        </thead>
        <tbody>
          {ENTITY_ORDER.map((e) => (
            <tr key={e} className="border-b border-border last:border-0">
              <td className="py-2.5 pl-4 pr-3 font-medium sm:pl-0">{ENTITY_LABEL[e]}</td>
              {EDITABLE_ROLES.map((r) => (
                <td key={r} className="px-3">
                  <div className="flex gap-3">
                    {ACTIONS.map((a) => (a === "delete" && !DELETABLE.includes(e) ? (
                      <span key={a} className="w-[4.5rem] text-xs text-muted-foreground" title="These records cannot be deleted in Tellbook">—</span>
                    ) : (
                      <label key={a} className="flex w-[4.5rem] items-center gap-1 text-xs pointer-coarse:py-1.5">
                        <input type="checkbox" name={`${r}:${e}:${a}`} defaultChecked={has.has(`${r}:${e}:${a}`)} disabled={!isAdmin}
                          aria-label={`${ROLE_TITLE[r]} may ${ACTION_LABEL[a].toLowerCase()} ${ENTITY_LABEL[e].toLowerCase()}`} className="pointer-coarse:size-5" />
                        {ACTION_LABEL[a]}
                      </label>
                    )))}
                  </div>
                </td>
              ))}
              <td className="px-3 text-xs text-muted-foreground">everything</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <>
      {saved && <p className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-200">Saved. The new rights apply right away, on every device.</p>}
      <Section title="Who may do what">
        {isAdmin ? (
          <form action={saveRights} className="space-y-4">
            {grid}
            <div className="flex flex-wrap items-center gap-3">
              <button className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/85 pointer-coarse:py-3">Save role rights</button>
              <span className="text-xs text-muted-foreground">Each change is kept in the change history.</span>
            </div>
          </form>
        ) : grid}
      </Section>
      <Section title="Good to know">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li><strong className="font-medium text-foreground">Change</strong> includes adding and removing images, pottery readings, levels and stratigraphic relations of that record.</li>
          <li><strong className="font-medium text-foreground">Delete</strong> works only for a record that nothing else depends on (for example a locus with no baskets).</li>
          <li>A person can also be limited to their own areas on the <Link href="/admin/users" className="underline">Team</Link> page: in other areas they can only look. Pottery types belong to no area.</li>
          <li>Admins may always do everything, and only admins can change the team list and these rights.</li>
          {!isAdmin && <li>Your role: <strong className="font-medium text-foreground">{me.role}</strong>{me.areas.length ? `, in area${me.areas.length > 1 ? "s" : ""} ${me.areas.join(", ")}` : ""}. Ask an admin if you need more.</li>}
        </ul>
      </Section>
    </>
  );
}
