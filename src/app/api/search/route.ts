import type { RowDataPacket } from "mysql2/promise";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { href, hrefForCode } from "@/lib/urls";

// GET /api/search?q=… — live results for the command palette (Ctrl+K).
// Understands record codes (12/W1/L105, AZK/24/S1/F706), bare locus/feature numbers,
// basket numbers (50083), object numbers (50083/1), pottery type codes and object names.
type Hit = { group: string; label: string; sub?: string; href: string };

export async function GET(req: Request) {
  if (!(await currentUser())) return Response.json({ error: "Sign in first" }, { status: 401 });
  const raw = (new URL(req.url).searchParams.get("q") ?? "").trim();
  const q = raw.replace(/\s+/g, "");
  if (!q) return Response.json({ hits: [] });
  const pool = db();
  const rows = async (sql: string, args: unknown[]) => (await pool.query<RowDataPacket[]>(sql, args))[0];
  const hits: Hit[] = [];
  const like = (s: string) => s.replace(/[\\%_]/g, (c) => "\\" + c);

  // Record codes, full or partial: 12/W1/L105, W1/L105, AZK/12/W1/F5
  const code = q.toUpperCase().replace(/^AZK\//, "");
  if (/[LF]\.?\d/.test(code) && code.includes("/")) {
    const pat = `%${like(code.replace(".", ""))}%`;
    for (const r of await rows("SELECT code, locus_type t, phase FROM locus WHERE code LIKE ? ORDER BY season_code DESC LIMIT 8", [pat])) {
      hits.push({ group: "Loci", label: String(r.code), sub: [r.t, r.phase].filter(Boolean).join(" · "), href: hrefForCode(String(r.code))! });
    }
    for (const r of await rows("SELECT code, feature_type t, phase FROM feature WHERE dup_no = 0 AND code LIKE ? ORDER BY season_code DESC LIMIT 8", [pat])) {
      hits.push({ group: "Features", label: String(r.code), sub: [r.t, r.phase].filter(Boolean).join(" · "), href: hrefForCode(String(r.code))! });
    }
  }
  // Bare locus/feature number: L105, F506, 105
  const bare = code.match(/^([LF])?\.?(\d{1,3})$/);
  if (bare) {
    const no = Number(bare[2]);
    if (bare[1] !== "F" && no < 500) {
      for (const r of await rows("SELECT code, locus_type t, phase FROM locus WHERE locus_no = ? ORDER BY season_code DESC LIMIT 8", [no])) {
        hits.push({ group: "Loci", label: String(r.code), sub: [r.t, r.phase].filter(Boolean).join(" · "), href: hrefForCode(String(r.code))! });
      }
    }
    if (bare[1] !== "L" && no >= 500) {
      for (const r of await rows("SELECT code, feature_type t, phase FROM feature WHERE dup_no = 0 AND feature_no = ? ORDER BY season_code DESC LIMIT 8", [no])) {
        hits.push({ group: "Features", label: String(r.code), sub: [r.t, r.phase].filter(Boolean).join(" · "), href: hrefForCode(String(r.code))! });
      }
    }
  }
  // Baskets: 4+ digits (prefix match), optional B
  const b = q.match(/^B?\.?(\d{4,6}(?:\.\d*)?)$/i);
  if (b) {
    for (const r of await rows(
      `SELECT b.basket_no, b.content, l.code FROM basket b LEFT JOIN locus l ON l.id = b.locus_id
        WHERE b.dup_no = 0 AND b.basket_no LIKE ? ORDER BY LENGTH(b.basket_no), b.basket_no LIMIT 8`, [`${like(b[1])}%`])) {
      hits.push({ group: "Baskets", label: `Basket ${r.basket_no}`, sub: [r.content, r.code].filter(Boolean).join(" · "), href: href.basket(String(r.basket_no)) });
    }
  }
  // Objects: 50083/1, or 50083/ for all objects of a basket
  const o = q.match(/^(\d{4,6}(?:\.\d+)?)\/(\S*)$/) ?? (b ? [q, b[1], ""] : null);
  if (o) {
    for (const r of await rows(
      `SELECT object_no, object_name, material FROM find_object WHERE dup_no = 0 AND object_no LIKE ? ORDER BY serial_no LIMIT 8`,
      [`${like(o[1])}/${like(o[2])}%`])) {
      hits.push({ group: "Objects", label: String(r.object_no), sub: [r.object_name, r.material].filter(Boolean).join(" · "), href: href.object(String(r.object_no)) });
    }
  }
  // Where the record is mentioned: its list page splits "the record itself" from "mentioned in".
  const firstOf = (group: string) => hits.findIndex((h) => h.group === group);
  for (const [group, list] of [["Loci", "loci"], ["Features", "features"], ["Baskets", "baskets"], ["Objects", "objects"]] as const) {
    if (firstOf(group) < 0) continue;
    const what = group === "Baskets" ? `basket ${raw.replace(/^B\.?\s*/i, "")}` : raw;
    hits.push({ group: "Mentions", label: `Where ${what} is mentioned`, sub: "the record and the texts that refer to it", href: `/${list}?q=${encodeURIComponent(raw)}` });
    break;
  }
  // Words: pottery types and object names
  if (/[a-z]{2,}/i.test(raw) && !hits.length) {
    for (const r of await rows("SELECT type_code, vessel_class, period FROM pottery_type WHERE type_code LIKE ? OR vessel_class LIKE ? ORDER BY type_code LIMIT 6", [`${like(q)}%`, `${like(raw)}%`])) {
      hits.push({ group: "Pottery types", label: String(r.type_code), sub: [r.vessel_class, r.period].filter(Boolean).join(" · "), href: href.type(String(r.type_code)) });
    }
    for (const r of await rows(
      `SELECT object_name, COUNT(*) n FROM find_object WHERE object_name LIKE ? GROUP BY object_name ORDER BY n DESC LIMIT 6`, [`${like(raw)}%`])) {
      hits.push({ group: "Object names", label: String(r.object_name), sub: `${r.n} objects`, href: `/objects?name=${encodeURIComponent(String(r.object_name))}` });
    }
    hits.push({ group: "Search text", label: `Loci mentioning “${raw}”`, href: `/loci?q=${encodeURIComponent(raw)}` });
    hits.push({ group: "Search text", label: `Baskets mentioning “${raw}”`, href: `/baskets?q=${encodeURIComponent(raw)}` });
  }
  return Response.json({ hits });
}
