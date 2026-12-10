"use server";

import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";

// Deleting a record (e.g. a locus opened by mistake). Allowed to the roles with the Delete right (Admin → Role rights),
// in their own areas,
// only when nothing else depends on it (its baskets, objects, sub-baskets…: those are moved or deleted first).
// The whole row is kept in the change history (old value, as JSON), so a deletion can be traced and undone by hand.

export type DeleteKind = "locus" | "feature" | "basket" | "object";
export type DeleteResult = { error: string } | null;
type Row = RowDataPacket & Record<string, unknown>;

const TABLE: Record<DeleteKind, string> = { locus: "locus", feature: "feature", basket: "basket", object: "find_object" };
const LIST: Record<DeleteKind, string> = { locus: "/loci", feature: "/features", basket: "/baskets", object: "/objects" };

const count = async (conn: PoolConnection, sql: string, args: unknown[]) => Number(((await conn.query<Row[]>(sql, args))[0][0]).n);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What still depends on the record; empty when it can go. */
async function blockers(conn: PoolConnection, kind: DeleteKind, id: string): Promise<string[]> {
  const out: string[] = [];
  const add = (n: number, what: string) => { if (n) out.push(what.replace("#", String(n))); };
  const incoming = async (k: "locus" | "feature") =>
    count(conn, "SELECT COUNT(*) n FROM strat_relation WHERE to_kind = ? AND to_id = ? AND from_id <> ? AND deleted_at IS NULL", [k, id, id]);
  if (kind === "locus") {
    const b = await count(conn, "SELECT COUNT(*) n FROM basket WHERE locus_id = ?", [id]);
    if (b) out.push(plural(b, "basket"));
    add(await count(conn, "SELECT COUNT(*) n FROM feature WHERE dug_as_locus_id = ?", [id]), "# feature(s) dug as this locus");
    add(await incoming("locus"), "# stratigraphic relation(s) recorded on other loci or features");
  } else if (kind === "feature") {
    add(await incoming("feature"), "# stratigraphic relation(s) recorded on other loci or features");
  } else if (kind === "basket") {
    const o = await count(conn, "SELECT COUNT(*) n FROM find_object WHERE basket_id = ?", [id]);
    if (o) out.push(plural(o, "object"));
    const s = await count(conn, "SELECT COUNT(*) n FROM basket WHERE parent_basket_id = ?", [id]);
    if (s) out.push(plural(s, "sub-basket"));
    const a = await count(conn, "SELECT COUNT(*) n FROM archaeobotany_sample WHERE basket_id = ?", [id]);
    if (a) out.push(plural(a, "archaeobotany sample"));
    add(await count(conn, "SELECT COUNT(*) n FROM object_join WHERE joined_basket_id = ?", [id]), "# object join(s) pointing to it");
  }
  return out;
}

export async function deleteRecord(kind: DeleteKind, id: string): Promise<DeleteResult> {
  if (!TABLE[kind] || !isUuid(id)) return { error: "Unknown record." };
  let user;
  try {
    user = await requirePermission("delete", kind, id);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const [[row]] = await conn.query<Row[]>(`SELECT * FROM ${TABLE[kind]} WHERE id = ? FOR UPDATE`, [id]);
    if (!row) throw new Error("This record was already deleted.");
    const blocked = await blockers(conn, kind, id);
    if (blocked.length) throw new Error(`It cannot be deleted while it still has ${blocked.join(", ")}. Move or delete those first.`);

    // What belongs only to this record goes with it.
    if (kind === "locus" || kind === "feature") {
      await conn.query("DELETE FROM strat_relation WHERE from_kind = ? AND from_id = ?", [kind, id]);
    }
    if (kind === "locus") await conn.query("UPDATE locus SET final_locus_id = NULL WHERE final_locus_id = ?", [id]);
    if (kind === "feature") await conn.query("DELETE FROM feature_elevation WHERE feature_id = ?", [id]);
    if (kind === "basket") await conn.query("DELETE FROM basket_period_reading WHERE basket_id = ?", [id]);
    if (kind === "object") await conn.query("DELETE FROM object_join WHERE object_id = ?", [id]);
    await conn.query("DELETE FROM media_link WHERE entity_type = ? AND entity_id = ?", [kind, id]);
    await conn.query(`DELETE FROM ${TABLE[kind]} WHERE id = ?`, [id]);

    const name = String(row.code ?? (kind === "basket" ? `basket ${row.basket_no}` : kind === "object" ? `object ${row.object_no}` : id));
    await conn.query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES (?, ?, NULL, ?, ?, ?)",
      [kind, id, JSON.stringify(row), `deleted: ${name}`, user.id]);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    return { error: e instanceof Error ? e.message : "Could not delete." };
  } finally {
    conn.release();
  }
  redirect(`${LIST[kind]}?deleted=1`);
}
