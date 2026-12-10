import "server-only";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import type { Entity } from "@/lib/permissions";

// The area a record belongs to, for the "own areas only" limit (src/lib/permissions.ts). Objects and archaeobotany
// samples belong to their basket's area. Pottery types belong to no area: undefined (no area check).

type Q = Pool | PoolConnection;

const SQL: Partial<Record<Entity, string>> = {
  locus: "SELECT id, area_code a FROM locus WHERE id IN (?)",
  feature: "SELECT id, area_code a FROM feature WHERE id IN (?)",
  basket: "SELECT id, area_code a FROM basket WHERE id IN (?)",
  object: "SELECT o.id, b.area_code a FROM find_object o LEFT JOIN basket b ON b.id = o.basket_id WHERE o.id IN (?)",
  archaeobotany: "SELECT s.id, b.area_code a FROM archaeobotany_sample s LEFT JOIN basket b ON b.id = s.basket_id WHERE s.id IN (?)",
};

/** Areas of several records of one kind: id → area (null if the record has none). */
export async function recordAreas(entity: Entity, ids: string[], q: Q = db()): Promise<Map<string, string | null>> {
  const sql = SQL[entity];
  if (!sql || !ids.length) return new Map();
  const [rows] = await q.query<RowDataPacket[]>(sql, [ids]);
  return new Map(rows.map((r) => [String(r.id), r.a == null ? null : String(r.a)]));
}

/** One record's area; null if it has none or does not exist; undefined for kinds of record without areas. */
export async function recordArea(entity: Entity, id: string, q?: Q): Promise<string | null | undefined> {
  if (!SQL[entity]) return undefined;
  return (await recordAreas(entity, [id], q)).get(id) ?? null;
}
