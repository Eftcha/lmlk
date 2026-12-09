"use server";

import { randomUUID } from "node:crypto";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { ENTITIES, type EntityKey } from "@/lib/entities";
import { parseField } from "@/lib/field-values";
import { requirePermission } from "@/lib/auth";
import { can, refusal, type Entity } from "@/lib/permissions";
import { recordArea } from "@/lib/record-area";
import { isUuid } from "@/lib/ids";
import { FEATURE_RANGE, LOCUS_RANGE } from "@/lib/numbering";
import { href } from "@/lib/urls";

export type CreateState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string>; existing?: string } | null;

class Invalid extends Error {
  constructor(public field: string, msg: string) { super(msg); }
}

const s = (form: FormData, k: string) => String(form.get(k) ?? "").trim();
const opt = (form: FormData, k: string) => s(form, k) || null;

function int(form: FormData, k: string, lo: number, hi: number, label: string): number {
  const v = s(form, k);
  if (!/^\d+$/.test(v) || Number(v) < lo || Number(v) > hi) throw new Invalid(k, `${label} must be a whole number from ${lo} to ${hi}`);
  return Number(v);
}
function season(form: FormData): number {
  return int(form, "season", 10, 99, "Season");
}
function area(form: FormData): string {
  const v = s(form, "area").toUpperCase();
  if (!/^[A-Z]\d{0,2}$/.test(v)) throw new Invalid("area", "Area is a letter and up to two digits, e.g. A1");
  return v;
}
async function one(conn: PoolConnection, sql: string, args: unknown[]) {
  const [[r]] = await conn.query<RowDataPacket[]>(sql, args);
  return r as (RowDataPacket & Record<string, unknown>) | undefined;
}

/**
 * The rest of the record, typed on the same screen (the sections of its card): checked like an edit and
 * written in the same transaction. Only fields the form showed are touched.
 */
async function writeSections(conn: PoolConnection, entity: EntityKey, id: string, form: FormData) {
  const def = ENTITIES[entity];
  const fields = def.fields.filter((f) => !f.readOnly && !f.hidden && form.has(f.col));
  const values: unknown[] = [];
  for (const fd of fields) {
    const p = parseField(fd, String(form.get(fd.col) ?? ""));
    if (!p.ok) throw new Invalid(fd.col, p.error);
    values.push(p.value);
  }
  if (fields.length) await conn.query(`UPDATE \`${def.table}\` SET ${fields.map((f) => `\`${f.col}\` = ?`).join(", ")} WHERE id = ?`, [...values, id]);
}

/** Common frame: checks, one transaction, version stamp, "created" history entry, then open the new record. */
const WITH_AUTHOR: Partial<Record<Entity, string>> = { locus: "locus", feature: "feature", basket: "basket", object: "find_object" };

async function create(form: FormData, entity: Entity, build: (conn: PoolConnection, version: number) => Promise<{ id: string; summary: string; href: string }>): Promise<CreateState> {
  const values = Object.fromEntries([...form.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));
  let user;
  try {
    user = await requirePermission("create", entity);
  } catch (e) {
    return { error: (e as Error).message, values };
  }
  const conn = await db().getConnection();
  let id = "", target = "";
  try {
    await conn.beginTransaction();
    await conn.query("UPDATE sync_counter SET value = LAST_INSERT_ID(value + 1) WHERE id = 1");
    const [[{ v }]] = await conn.query<RowDataPacket[]>("SELECT LAST_INSERT_ID() v");
    const res = await build(conn, Number(v));
    id = res.id;
    // Area limit (Admin → Team): the new record's area is known only now (typed, or from its locus or basket).
    if (user.areas.length) {
      const ar = await recordArea(entity, id, conn);
      if (!can(user, "create", entity, ar)) throw new Error(refusal(user, "create", entity, ar));
    }
    target = res.href;
    const table = WITH_AUTHOR[entity];
    if (table) await conn.query(`UPDATE ${table} SET created_by = ?, updated_by = ? WHERE id = ?`, [user.id, user.id, id]);
    await conn.query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES (?, ?, NULL, NULL, ?, ?)",
      [entity, id, `created: ${res.summary}`, user.id]);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    if (e instanceof Invalid) return { error: "Please correct the marked field.", fieldErrors: { [e.field]: e.message }, values };
    if (e instanceof Exists) return { error: e.message, existing: e.link, values };
    return { error: e instanceof Error ? e.message : "Could not create the record.", values };
  } finally {
    conn.release();
  }
  redirect(`${target}${target.includes("?") ? "&" : "?"}new=1`);
}

class Exists extends Error {
  constructor(msg: string, public link: string) { super(msg); }
}

async function ensureSeasonArea(conn: PoolConnection, seasonCode: number, areaCode: string | null) {
  await conn.query("INSERT IGNORE INTO season (code, year, is_current) VALUES (?, ?, FALSE)", [seasonCode, 2000 + seasonCode]);
  if (areaCode) await conn.query("INSERT IGNORE INTO area (code) VALUES (?)", [areaCode]);
}

// ------------------------------------------------------------------ locus
export async function createLocus(_p: CreateState, form: FormData): Promise<CreateState> {
  return create(form, "locus", async (conn, v) => {
    const se = season(form), ar = area(form), no = int(form, "locus_no", LOCUS_RANGE[0], LOCUS_RANGE[1], "Locus number");
    if (await one(conn, "SELECT 1 FROM locus WHERE season_code = ? AND area_code = ? AND locus_no = ?", [se, ar, no])) {
      throw new Exists(`Locus AZK/${se}/${ar}/L${no} already exists.`, href.locus(se, ar, no));
    }
    await ensureSeasonArea(conn, se, ar);
    const id = randomUUID();
    await conn.query("INSERT INTO locus (id, season_code, area_code, locus_no, row_version) VALUES (?, ?, ?, ?, ?)", [id, se, ar, no, v]);
    await writeSections(conn, "locus", id, form);
    return { id, summary: `AZK/${se}/${ar}/L${no}`, href: href.locus(se, ar, no) };
  });
}

// ------------------------------------------------------------------ feature
export async function createFeature(_p: CreateState, form: FormData): Promise<CreateState> {
  return create(form, "feature", async (conn, v) => {
    const se = season(form), ar = area(form), no = int(form, "feature_no", FEATURE_RANGE[0], FEATURE_RANGE[1], "Feature number");
    if (await one(conn, "SELECT 1 FROM feature WHERE season_code = ? AND area_code = ? AND feature_no = ?", [se, ar, no])) {
      throw new Exists(`Feature AZK/${se}/${ar}/F${no} already exists.`, href.feature(se, ar, no));
    }
    const dug = s(form, "dug_as_locus_id");
    if (dug && !(isUuid(dug) && (await one(conn, "SELECT 1 FROM locus WHERE id = ?", [dug])))) throw new Invalid("dug_as_locus_id", "Locus not found");
    await ensureSeasonArea(conn, se, ar);
    const id = randomUUID();
    await conn.query("INSERT INTO feature (id, season_code, area_code, feature_no, dug_as_locus_id, row_version) VALUES (?, ?, ?, ?, ?, ?)",
      [id, se, ar, no, dug || null, v]);
    await writeSections(conn, "feature", id, form);
    return { id, summary: `AZK/${se}/${ar}/F${no}`, href: href.feature(se, ar, no) };
  });
}

// ------------------------------------------------------------------ basket (from a locus, or a sub-basket of a basket)
export async function createBasket(_p: CreateState, form: FormData): Promise<CreateState> {
  return create(form, "basket", async (conn, v) => {
    const no = s(form, "basket_no");
    if (!/^\d{4,6}(\.\d{1,2})?$/.test(no)) throw new Invalid("basket_no", "Basket number is 4–6 digits, e.g. 96020");
    const taken = await one(conn, "SELECT basket_no FROM basket WHERE basket_no = ? LIMIT 1", [no]);
    if (taken) throw new Exists(`Basket ${no} already exists.`, href.basket(no));

    const parentId = s(form, "parent_id");
    const locusId = s(form, "locus_id");
    let base: Record<string, unknown>;
    if (parentId) {
      const p = isUuid(parentId) ? await one(conn, "SELECT * FROM basket WHERE id = ?", [parentId]) : undefined;
      if (!p) throw new Error("The parent basket was not found.");
      if (p.parent_basket_id) throw new Error("A sub-basket cannot have sub-baskets of its own (as in FileMaker).");
      // As FileMaker's sub-basket script: copy locus, area, square, season and both levels from the parent.
      base = { locus_id: p.locus_id, season_code: p.season_code, area_code: p.area_code, square: p.square,
        from_level: p.from_level, to_level: p.to_level, parent_basket_id: p.id };
    } else {
      const l = isUuid(locusId) ? await one(conn, "SELECT id, season_code, area_code, square FROM locus WHERE id = ?", [locusId]) : undefined;
      if (!l) throw new Error("The locus was not found.");
      base = { locus_id: l.id, season_code: l.season_code, area_code: l.area_code, square: l.square,
        from_level: null, to_level: null, parent_basket_id: null };
    }
    const id = randomUUID();
    // Square and levels start as the parent's / the locus's; what was typed on the screen then replaces them.
    await conn.query(
      `INSERT INTO basket (id, basket_no, locus_id, parent_basket_id, season_code, area_code, square, from_level, to_level, row_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, no, base.locus_id, base.parent_basket_id, base.season_code, base.area_code, base.square, base.from_level, base.to_level, v]);
    await writeSections(conn, "basket", id, form);
    if (parentId) {
      // As FileMaker's sub-basket script: the parent's levels (with their coordinates) come along.
      await conn.query(
        `INSERT INTO basket_level (id, basket_id, seq, kind, level, easting, northing, note)
         SELECT UUID(), ?, seq, kind, level, easting, northing, note FROM basket_level WHERE basket_id = ?`, [id, parentId]);
    }
    return { id, summary: `basket ${no}${parentId ? " (sub-basket)" : ""}`, href: href.basket(no) };
  });
}

// ------------------------------------------------------------------ object (from a basket)
export async function createObject(_p: CreateState, form: FormData): Promise<CreateState> {
  return create(form, "object", async (conn, v) => {
    const basketId = s(form, "basket_id");
    const b = isUuid(basketId) ? await one(conn, "SELECT id, basket_no FROM basket WHERE id = ?", [basketId]) : undefined;
    if (!b) throw new Error("The basket was not found.");
    const serial = int(form, "serial_no", 1, 999, "Serial number");
    const objectNo = `${b.basket_no}/${serial}`;
    if (await one(conn, "SELECT 1 FROM find_object WHERE basket_id = ? AND serial_no = ?", [basketId, serial])) {
      throw new Exists(`Object ${objectNo} already exists.`, href.object(objectNo));
    }
    const id = randomUUID();
    await conn.query(
      `INSERT INTO find_object (id, basket_id, serial_no, object_no, object_name, material, description, row_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, basketId, serial, objectNo, opt(form, "object_name"), opt(form, "material"), opt(form, "description"), v]);
    return { id, summary: `object ${objectNo}`, href: href.object(objectNo) };
  });
}

// ------------------------------------------------------------------ archaeobotany sample (from a basket)
export async function createSample(_p: CreateState, form: FormData): Promise<CreateState> {
  return create(form, "archaeobotany", async (conn, v) => {
    const basketId = s(form, "basket_id");
    const b = isUuid(basketId) ? await one(conn, "SELECT id, basket_no FROM basket WHERE id = ?", [basketId]) : undefined;
    if (!b) throw new Error("The basket was not found.");
    const c14 = s(form, "c14_relevant");
    const id = randomUUID();
    await conn.query(
      "INSERT INTO archaeobotany_sample (id, basket_id, sample_type, c14_relevant, description, row_version) VALUES (?, ?, ?, ?, ?, ?)",
      [id, basketId, opt(form, "sample_type"), c14 === "" ? null : Number(c14), opt(form, "description"), v]);
    return { id, summary: `sample from basket ${b.basket_no}`, href: href.botany(id) };
  });
}

// ------------------------------------------------------------------ pottery type
export async function createType(_p: CreateState, form: FormData): Promise<CreateState> {
  return create(form, "pottery_type", async (conn, v) => {
    const code = s(form, "type_code");
    if (!/^[A-Za-z]{1,4}\d{1,4}[A-Za-z0-9]{0,8}$/.test(code)) throw new Invalid("type_code", "Type code looks like BL101a or CP101");
    if (await one(conn, "SELECT 1 FROM pottery_type WHERE type_code = ?", [code])) throw new Exists(`Type ${code} already exists.`, href.type(code));
    const id = randomUUID();
    await conn.query(
      "INSERT INTO pottery_type (id, type_code, vessel_class, period, description, row_version) VALUES (?, ?, ?, ?, ?, ?)",
      [id, code, opt(form, "vessel_class"), opt(form, "period"), opt(form, "description"), v]);
    return { id, summary: `type ${code}`, href: href.type(code) };
  });
}
