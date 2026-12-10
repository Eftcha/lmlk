import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";

// Data for the Overview page: the current season, seen from one area.
type Row = RowDataPacket & Record<string, unknown>;
const q = async (sql: string, args: unknown[] = []) => (await db().query<Row[]>(sql, args))[0];

export async function currentSeasonCode(): Promise<number> {
  const [r] = await q("SELECT code FROM season ORDER BY is_current DESC, code DESC LIMIT 1");
  return Number(r?.code ?? 26);
}

/** Areas dug this season, busiest first, then every other area (for someone starting a new one). */
export async function seasonAreas(season: number): Promise<string[]> {
  const dug = (await q("SELECT area_code a, COUNT(*) n FROM basket WHERE season_code = ? AND area_code IS NOT NULL GROUP BY area_code ORDER BY n DESC", [season])).map((x) => String(x.a));
  const all = (await q("SELECT code a FROM area ORDER BY code")).map((x) => String(x.a));
  return [...dug, ...all.filter((a) => !dug.includes(a))];
}

/** Loci without a closing date in this season and area, most recently used first. */
export async function openLoci(season: number, area: string) {
  return q(
    `SELECT l.code, l.season_code, l.area_code, l.locus_no, l.locus_type, l.square, l.phase, l.date_open,
            (SELECT COUNT(*) FROM basket b WHERE b.locus_id = l.id) baskets,
            (SELECT MAX(b.basket_date) FROM basket b WHERE b.locus_id = l.id) last_basket,
            (SELECT b.to_level FROM basket b WHERE b.locus_id = l.id AND b.to_level IS NOT NULL
              ORDER BY b.basket_date DESC, b.basket_no + 0 DESC LIMIT 1) last_level,
            l.id
       FROM locus l
      WHERE l.season_code = ? AND l.area_code = ? AND l.date_close IS NULL AND l.deleted_at IS NULL
      ORDER BY last_basket IS NULL, last_basket DESC, l.locus_no`,
    [season, area]);
}

/** Totals for the season, and per area. */
export async function seasonCounts(season: number) {
  const [loci, baskets, objects, photos] = await Promise.all([
    q("SELECT area_code a, COUNT(*) n FROM locus WHERE season_code = ? GROUP BY area_code", [season]),
    q("SELECT area_code a, COUNT(*) n FROM basket WHERE season_code = ? GROUP BY area_code", [season]),
    q("SELECT b.area_code a, COUNT(*) n FROM find_object o JOIN basket b ON b.id = o.basket_id WHERE b.season_code = ? GROUP BY b.area_code", [season]),
    q("SELECT area_code a, COUNT(*) n FROM media WHERE season_code = ? AND file_status = 'attached' AND deleted_at IS NULL GROUP BY area_code", [season]),
  ]);
  const shape = (rows: Row[]) => ({
    total: rows.reduce((s, r) => s + Number(r.n), 0),
    byArea: Object.fromEntries(rows.map((r) => [String(r.a ?? "?"), Number(r.n)])) as Record<string, number>,
  });
  return { loci: shape(loci), baskets: shape(baskets), objects: shape(objects), photos: shape(photos) };
}

/** Baskets per excavation day in an area: the last 14 days that had any basket this season. */
export async function basketsPerDay(season: number, area: string) {
  const r = await q(
    `SELECT basket_date d, COUNT(*) n FROM basket
      WHERE season_code = ? AND area_code = ? AND basket_date IS NOT NULL
      GROUP BY basket_date ORDER BY basket_date DESC LIMIT 14`,
    [season, area]);
  return r.reverse().map((x) => ({ date: String(x.d), n: Number(x.n) }));
}

/** To-do counts for this season and area; each links to the matching filtered list. */
export async function needsAttention(season: number, area: string) {
  const one = async (sql: string, args: unknown[]) => Number((await q(sql, args))[0]?.n ?? 0);
  const [noLocus, noPhase, waiting, notAttached, dupBaskets] = await Promise.all([
    one("SELECT COUNT(*) n FROM basket WHERE season_code = ? AND area_code = ? AND locus_id IS NULL", [season, area]),
    one("SELECT COUNT(*) n FROM locus WHERE season_code = ? AND area_code = ? AND (phase IS NULL OR phase = '')", [season, area]),
    one("SELECT COUNT(*) n FROM basket WHERE season_code = ? AND area_code = ? AND status = 'W'", [season, area]),
    one("SELECT COUNT(*) n FROM media WHERE season_code = ? AND area_code = ? AND file_status = 'referenced' AND deleted_at IS NULL", [season, area]),
    one(`SELECT COUNT(*) n FROM basket WHERE season_code = ? AND area_code = ?
           AND basket_no IN (SELECT basket_no FROM (SELECT basket_no FROM basket WHERE dup_no > 0) d)`, [season, area]),
  ]);
  const s = `season=${season}&area=${encodeURIComponent(area)}`;
  return [
    { label: "Baskets with no locus", n: noLocus, href: `/baskets?${s}&nolocus=1` },
    { label: "Loci with no phase", n: noPhase, href: `/loci?${s}&nophase=1` },
    { label: "Baskets marked W (waiting for other baskets)", n: waiting, href: `/baskets?${s}&status=W` },
    { label: "Basket numbers used twice", n: dupBaskets, href: `/baskets?${s}&dups=1` },
    { label: "Photo names with no file attached yet", n: notAttached, href: null },
  ];
}

/** Newest objects with a photo in this season and area. */
export async function latestFinds(season: number, area: string) {
  return q(
    `SELECT o.object_no, o.dup_no, o.object_name, o.material, x.thumb
       FROM find_object o JOIN basket b ON b.id = o.basket_id
       JOIN (SELECT ml.entity_id, MIN(m.id) thumb FROM media_link ml JOIN media m ON m.id = ml.media_id
              WHERE ml.entity_type = 'object' AND m.file_status = 'attached' AND ml.deleted_at IS NULL AND m.deleted_at IS NULL GROUP BY ml.entity_id) x ON x.entity_id = o.id
      WHERE b.season_code = ? AND b.area_code = ?
      ORDER BY b.basket_date DESC, b.basket_no + 0 DESC, o.serial_no DESC LIMIT 12`,
    [season, area]);
}

const TABLES: Record<string, [string, string]> = {
  locus: ["locus", "code"], feature: ["feature", "code"], basket: ["basket", "CONCAT('Basket ', basket_no)"],
  object: ["find_object", "object_no"], pottery_type: ["pottery_type", "type_code"], archaeobotany: ["archaeobotany_sample", "'Botany sample'"],
};

/** The last records changed in Tellbook (optionally only by one person), one line per record. */
export async function recentChanges(userId?: string) {
  const rows = await q(
    `SELECT c.entity_type, c.entity_id, MAX(c.server_time) t, MAX(c.field_name IS NULL AND c.new_value LIKE 'created:%') created,
            COUNT(*) n, SUBSTRING_INDEX(GROUP_CONCAT(u.display_name ORDER BY c.id DESC), ',', 1) who
       FROM change_log c LEFT JOIN app_user u ON u.id = c.user_id
      WHERE c.entity_type IN (?)${userId ? " AND c.user_id = ?" : ""}
      GROUP BY c.entity_type, c.entity_id ORDER BY t DESC LIMIT 8`, userId ? [Object.keys(TABLES), userId] : [Object.keys(TABLES)]);
  const out: { type: string; row: Row; what: string; who: string; when: string }[] = [];
  for (const r of rows) {
    const t = TABLES[r.entity_type as string];
    if (!t) continue;
    const [rec] = await q(`SELECT *, ${t[1]} AS label FROM ${t[0]} WHERE id = ?`, [r.entity_id]);
    if (!rec) continue;
    out.push({ type: String(r.entity_type), row: rec, what: Number(r.created) ? "created" : `${r.n} change${Number(r.n) === 1 ? "" : "s"}`,
      who: String(r.who ?? "someone"), when: String(r.t).slice(0, 16) });
  }
  return out;
}
