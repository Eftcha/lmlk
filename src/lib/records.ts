import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";

// Minimal record lookup for the photo check page. The real record screens come later.
export type EntityType = "locus" | "feature" | "object" | "pottery_type";

export type Photo = {
  id: string;
  file_status: "referenced" | "attached";
  kind: string;
  original_name: string | null;
  photo_ref: string | null;
  width_px: number | null;
  height_px: number | null;
};

export type RecordView = {
  type: EntityType;
  id: string;
  title: string;
  details: [string, string | null][];
  photos: Photo[];
};

const LABEL: Record<EntityType, string> = { locus: "Locus", feature: "Feature", object: "Object", pottery_type: "Pottery type" };

export async function findRecord(query: string): Promise<RecordView | null> {
  const q = query.trim().replace(/\s+/g, "");
  const pool = db();
  let type: EntityType | null = null;
  let row: RowDataPacket | undefined;

  const code = q.match(/^(?:AZK\/)?(\d{2})\/([A-Za-z]\d*)\/([LF])(\d+)$/i);
  if (code) {
    const full = `AZK/${code[1]}/${code[2].toUpperCase()}/${code[3].toUpperCase()}${Number(code[4])}`;
    if (code[3].toUpperCase() === "L") {
      type = "locus";
      [[row]] = await pool.query<RowDataPacket[]>(
        "SELECT id, code AS title, locus_type, phase, period, square, description FROM locus WHERE code = ?", [full]);
    } else {
      type = "feature";
      [[row]] = await pool.query<RowDataPacket[]>(
        "SELECT id, code AS title, feature_type, phase, period, square, description FROM feature WHERE code = ? ORDER BY dup_no LIMIT 1", [full]);
    }
  } else if (/^\d{5}(\.\d+)?\/\S+$/.test(q)) {
    type = "object";
    [[row]] = await pool.query<RowDataPacket[]>(
      `SELECT o.id, o.object_no AS title, o.object_name, o.material, o.period, l.code AS locus, o.description
         FROM find_object o LEFT JOIN basket b ON b.id = o.basket_id LEFT JOIN locus l ON l.id = b.locus_id
        WHERE o.object_no = ? ORDER BY o.dup_no LIMIT 1`, [q]);
  } else {
    type = "pottery_type";
    [[row]] = await pool.query<RowDataPacket[]>(
      "SELECT id, type_code AS title, vessel_class, period, rim, description FROM pottery_type WHERE type_code = ?", [q]);
  }
  if (!type || !row) return null;

  const [photos] = await pool.query<RowDataPacket[]>(
    `SELECT m.id, m.file_status, m.kind, m.original_name, m.photo_ref, m.width_px, m.height_px
       FROM media_link l JOIN media m ON m.id = l.media_id
      WHERE l.entity_type = ? AND l.entity_id = ? AND l.deleted_at IS NULL AND m.deleted_at IS NULL
      ORDER BY m.file_status = 'referenced', l.seq, m.original_name`, [type, row.id]);

  const { id, title, ...rest } = row;
  return {
    type,
    id,
    title: `${LABEL[type]} ${title}`,
    details: Object.entries(rest).map(([k, v]) => [k.replace(/_/g, " "), v == null ? null : String(v)]),
    photos: photos as Photo[],
  };
}

// A few records that have attached images, to try the page with.
export async function exampleRecords(): Promise<{ label: string; query: string; n: number }[]> {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT t.entity_type, COALESCE(lo.code, fe.code, ob.object_no, ty.type_code) AS q, t.n FROM (
        SELECT l.entity_type, l.entity_id, COUNT(*) AS n,
               ROW_NUMBER() OVER (PARTITION BY l.entity_type ORDER BY COUNT(*) DESC, l.entity_id) AS rn
          FROM media_link l JOIN media m ON m.id = l.media_id
         WHERE m.file_status = 'attached' AND l.entity_type IN ('locus','feature','object','pottery_type')
         GROUP BY l.entity_type, l.entity_id) t
       LEFT JOIN locus lo ON t.entity_type = 'locus' AND lo.id = t.entity_id
       LEFT JOIN feature fe ON t.entity_type = 'feature' AND fe.id = t.entity_id
       LEFT JOIN find_object ob ON t.entity_type = 'object' AND ob.id = t.entity_id
       LEFT JOIN pottery_type ty ON t.entity_type = 'pottery_type' AND ty.id = t.entity_id
      WHERE t.rn <= 3 ORDER BY t.entity_type, t.n DESC`);
  return rows.map((r) => ({ label: LABEL[r.entity_type as EntityType], query: String(r.q), n: Number(r.n) }));
}
