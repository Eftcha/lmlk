import { Suspense } from "react";
import type { RowDataPacket } from "mysql2/promise";
import Link from "next/link";
import { EditForm } from "@/components/edit-form";
import { NotFound } from "@/components/record";
import { PageHeader, Skeleton } from "@/components/ui";
import { suggestions } from "@/lib/data";
import { db } from "@/lib/db";
import { editingEnabled } from "@/lib/editing";
import { ENTITIES, sections, type EntityKey } from "@/lib/entities";
import { isUuid } from "@/lib/ids";
import { detailHref } from "@/lib/urls";

export default function Page({ params }: PageProps<"/edit/[entity]/[id]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Edit params={params} />
    </Suspense>
  );
}

const TITLE_COLS: Record<EntityKey, string> = {
  locus: "code", feature: "code", basket: "basket_no", object: "object_no", pottery_type: "type_code", archaeobotany: "id",
};

async function Edit({ params }: { params: PageProps<"/edit/[entity]/[id]">["params"] }) {
  const { entity, id } = await params;
  const def = ENTITIES[entity as EntityKey];
  if (!def || !isUuid(id)) return <NotFound what="Record" />;
  if (!editingEnabled()) {
    return <p className="text-sm text-zinc-500">Editing is switched off on this server (set EDITING_ENABLED=true; only on a server without outside access until sign-in exists).</p>;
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
      <PageHeader kicker={<Link href={back} className="hover:underline">← Back without saving</Link>} title={`Edit ${def.label.toLowerCase()} ${String(row[TITLE_COLS[def.key]])}`}>
        <span className="text-zinc-500">Number, season and area are fixed. Every change is kept in the record&apos;s change history.</span>
      </PageHeader>
      <EditForm entity={def.key} id={id} version={Number(row.row_version)} sections={sections(def)} initial={initial} suggestions={sug} cancelHref={back} />
    </div>
  );
}
