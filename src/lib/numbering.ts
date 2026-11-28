import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";

// Suggested numbers for new records, following the numbering seen in the FileMaker data.
// They are only suggestions: the person entering the record can type another number,
// and the create action checks that the number is free.

type Row = RowDataPacket & Record<string, unknown>;
const q = async (sql: string, args: unknown[] = []) => (await db().query<Row[]>(sql, args))[0];

export const LOCUS_RANGE = [1, 499] as const;
export const FEATURE_RANGE = [500, 999] as const;

/**
 * Object serial series by material (e.g. 50083/1 pottery, 50083/50 stone).
 * Read from the FileMaker data and confirmed by the excavation team on 2026-11-28.
 */
export const OBJECT_SERIES = [
  { key: "clay", label: "Clay / pottery", from: 1, to: 39 },
  { key: "bone", label: "Bone / shell", from: 40, to: 49 },
  { key: "stone", label: "Stone", from: 50, to: 59 },
  { key: "metal", label: "Metal", from: 60, to: 79 },
  { key: "beads", label: "Beads / jewellery", from: 80, to: 99 },
] as const;

export async function currentSeason(): Promise<number> {
  const [r] = await q("SELECT code FROM season ORDER BY is_current DESC, code DESC LIMIT 1");
  return Number(r?.code ?? new Date().getFullYear() - 2000);
}

/** Today in Israel, as YYYY-MM-DD. */
export function todayIsrael(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
}

/**
 * Next locus or feature number in an area: continues from the highest number used in that
 * area this season, or in the latest earlier season (numbers run on across seasons).
 */
export async function nextLocusOrFeatureNo(kind: "locus" | "feature", season: number, area: string) {
  const [table, col, [lo, hi]] = kind === "locus" ? ["locus", "locus_no", LOCUS_RANGE] : ["feature", "feature_no", FEATURE_RANGE];
  const rows = await q(
    `SELECT season_code s, MAX(${col}) mx FROM ${table} WHERE area_code = ? AND season_code <= ? AND ${col} BETWEEN ? AND ?
      GROUP BY season_code ORDER BY season_code DESC LIMIT 1`, [area, season, lo, hi]);
  const used = new Set((await q(`SELECT ${col} n FROM ${table} WHERE season_code = ? AND area_code = ?`, [season, area])).map((r) => Number(r.n)));
  const lastUsed = rows[0] ? { season: Number(rows[0].s), no: Number(rows[0].mx) } : null;
  let n = lastUsed ? lastUsed.no + 1 : kind === "locus" ? 100 : 500;
  while (used.has(n) && n <= hi) n++;
  return { suggested: n <= hi ? n : null, lastUsed };
}

/** Next basket number in the block of an area: after the highest number used there in the latest season. */
export async function nextBasketNo(season: number | null, area: string | null) {
  if (!area) return { suggested: null, lastUsed: null as string | null };
  const [r] = await q(
    `SELECT MAX(basket_no + 0) mx FROM basket WHERE area_code = ? AND basket_no REGEXP '^[0-9]+$'
        AND season_code = (SELECT MAX(season_code) FROM basket WHERE area_code = ? AND season_code <= ?)`,
    [area, area, season ?? 99]);
  if (!r?.mx) return { suggested: null, lastUsed: null };
  let n = Number(r.mx) + 1;
  for (;;) {
    const [taken] = await q("SELECT 1 FROM basket WHERE basket_no = ? LIMIT 1", [String(n)]);
    if (!taken) break;
    n++;
  }
  return { suggested: String(n), lastUsed: String(r.mx) };
}

/** Serial numbers already used in a basket (to suggest the next free one per series). */
export async function usedSerials(basketId: string): Promise<number[]> {
  return (await q("SELECT serial_no s FROM find_object WHERE basket_id = ? AND serial_no IS NOT NULL", [basketId])).map((r) => Number(r.s));
}

export function nextSerial(used: number[], series: { from: number; to: number }): number | null {
  const set = new Set(used);
  for (let n = series.from; n <= series.to; n++) if (!set.has(n)) return n;
  return null;
}
