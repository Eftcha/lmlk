import { Suspense } from "react";
import type { RowDataPacket } from "mysql2/promise";
import Link from "next/link";
import { EditForm } from "@/components/edit-form";
import { NotFound } from "@/components/record";
import { PageHeader, Skeleton } from "@/components/app-ui";
import { suggestions } from "@/lib/data";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can, refusal } from "@/lib/permissions";
import { recordArea } from "@/lib/record-area";
import { ENTITIES, formSections, type EntityKey } from "@/lib/entities";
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
  const [{ entity, id }] = await Promise.all([params, searchParams]); // ?new=1 is shown as a toast (FlashToast)
  const def = ENTITIES[entity as EntityKey];
  if (!def || !isUuid(id)) return <NotFound what="Record" />;
  const user = await requireUser();
  if (!can(user, "edit", def.key)) {
    return <p className="text-sm text-muted-foreground">Your role ({user.role}) cannot edit this kind of record. Ask an admin if you need to.</p>;
  }
  const [[row]] = await db().query<RowDataPacket[]>(`SELECT * FROM \`${def.table}\` WHERE id = ?`, [id]);
  if (!row) return <NotFound what={def.label} />;
  const area = user.areas.length ? await recordArea(def.key, id) : undefined;
  if (!can(user, "edit", def.key, area)) return <p className="text-sm text-muted-foreground">{refusal(user, "edit", def.key, area)} Ask an admin if you need to.</p>;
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
        <span className="text-muted-foreground">Number, season and area are fixed. Every change is kept in the record&apos;s change history.</span>
      </PageHeader>
      <EditForm entity={def.key} id={id} version={Number(row.row_version)} sections={formSections(def, initial)} initial={initial} suggestions={sug} cancelHref={back} />
    </div>
  );
}
