import { Suspense } from "react";
import type { RowDataPacket } from "mysql2/promise";
import Link from "next/link";
import { EditForm } from "@/components/edit-form";
import { NotFound } from "@/components/record";
import { PageHeader, Skeleton } from "@/components/ui";
import { suggestions } from "@/lib/data";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { ENTITIES, sections, type EntityKey } from "@/lib/entities";
import { isUuid } from "@/lib/ids";
import { detailHref } from "@/lib/urls";

export default function Page({ params, searchParams }: PageProps<"/edit/[entity]/[id]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Edit params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const TITLE_COLS: Record<EntityKey, string> = {
  locus: "code", feature: "code", basket: "basket_no", object: "object_no", pottery_type: "type_code", archaeobotany: "id",
};

async function Edit({ params, searchParams }: Pick<PageProps<"/edit/[entity]/[id]">, "params" | "searchParams">) {
  const [{ entity, id }, sp] = await Promise.all([params, searchParams]);
  const justCreated = sp.new === "1";
  const def = ENTITIES[entity as EntityKey];
  if (!def || !isUuid(id)) return <NotFound what="Record" />;
  const user = await requireUser();
  if (!can(user.role, "edit", def.key)) {
    return <p className="text-sm text-zinc-500">Your role ({user.role}) cannot edit this kind of record. Ask an admin if you need to.</p>;
  }
  const [[row]] = await db().query<RowDataPacket[]>(`SELECT * FROM \`${def.table}\` WHERE id = ?`, [id]);
  if (!row) return <NotFound what={def.label} />;
  const sug = await suggestions(def.table, def.fields.filter((f) => f.suggest).map((f) => f.col));
  const initial: Record<string, string> = {};
  for (const fd of def.fields) {
    const v = row[fd.col];
    initial[fd.col] = v == null ? "" : fd.type === "decimal" ? String(Number(v)) : fd.type === "bool" ? String(Number(v)) : String(v);
  }
  const back = detailHref(def.key, row);
  return (
    <div className="space-y-4">
      <PageHeader kicker={<Link href={back} className="hover:underline">← Back without saving</Link>} title={def.key === "archaeobotany" ? "Edit archaeobotany sample" : `Edit ${def.label.toLowerCase()} ${String(row[TITLE_COLS[def.key]])}`}>
        <span className="text-zinc-500">Number, season and area are fixed. Every change is kept in the record&apos;s change history.</span>
      </PageHeader>
      {justCreated && (
        <p className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-200">
          Created. Fill in the rest of the record now, or <Link href={back} className="font-medium underline">open it</Link> and come back later.
        </p>
      )}
      <EditForm entity={def.key} id={id} version={Number(row.row_version)} sections={sections(def)} initial={initial} suggestions={sug} cancelHref={back} />
    </div>
  );
}
