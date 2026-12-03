// Imports the images saved out of FileMaker by the "Export container images for web app" script
// (db/filemaker/make_export_script.py) and attaches them to the imported records.
//
//   npm run db:import-images [-- <export folder>]
//
// Default folder: ../FileMaker/FM2026/Container Export. Files are stored under MEDIA_DIR
// (default ../media-store): orig/ keeps the untouched file, web/ a 1600 px JPEG, thumb/ a 400 px JPEG.
// File names look like  AZK_12_W1_L100__r5573__Plan__plan L100.jpg  (record key, FileMaker record id,
// field, original name). Identical files are stored once (sha256) and linked to every record.
// When the original name matches a photo slot from the CONTACT fields on the same record
// (IMG_7393.JPG ↔ "IMG 7393"), the slot is filled instead of adding a second photo.
// Safe to re-run: existing files are skipped and rows are upserted. Re-run it after `npm run db:load`.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, readdir, stat, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import sharp from "sharp";
import exifReader from "exif-reader";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.resolve(process.argv.slice(2).find((a) => !a.startsWith("--")) ?? path.join(root, "..", "FileMaker", "FM2026", "Container Export"));
const MEDIA = path.resolve(process.env.MEDIA_DIR ?? path.join(root, "..", "media-store"));
const CONVERT = path.join(MEDIA, "_convert");
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
sharp.cache(false);
sharp.concurrency(2);

// ------------------------------------------------------------------ helpers
const exists = (p) => access(p).then(() => true, () => false);
const norm = (s) => String(s ?? "").replace(/\.[A-Za-z0-9]{2,4}$/, "").replace(/[\s_\-]+/g, "").toUpperCase();
function uuidFromHex(h) {
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const uid = (...parts) => uuidFromHex(createHash("sha1").update(parts.join("|")).digest("hex"));
const sha256File = (p) =>
  new Promise((res, rej) => {
    const h = createHash("sha256");
    createReadStream(p).on("data", (d) => h.update(d)).on("end", () => res(h.digest("hex"))).on("error", rej);
  });
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".bmp": "image/bmp", ".wmf": "image/wmf",
  ".emf": "image/emf", ".tif": "image/tiff", ".tiff": "image/tiff", ".gif": "image/gif" };
const NEEDS_CONVERT = new Set([".bmp", ".wmf", ".emf"]);
const FIELD_ORDER = {
  Locus: ["Picture", "Plan", "Picture2", "Picture3"],
  Feature: ["Pic1", "Pic2", "Pic3", "PIC4"],
  Object: ["picture", "Drawing", "picture2", "picture3"],
  Type: ["Picture", "Drawing"],
  Archaeobotany: ["Pictures", "Picture2"],
};
const ENTITY = { Locus: "locus", Feature: "feature", Object: "object", Type: "pottery_type", Archaeobotany: "archaeobotany" };
const issues = [];
const issue = (table, key, field, value, text) => issues.push([table, key, field, value, text]);

// ------------------------------------------------------------------ list files
const files = [];
for (const table of await readdir(SRC)) {
  if (!FIELD_ORDER[table]) continue;
  for (const name of await readdir(path.join(SRC, table))) {
    const full = path.join(SRC, table, name);
    const st = await stat(full);
    if (!st.isFile()) continue;
    const parts = name.split("__");
    const ok = parts.length >= 4 && /^r\d+$/.test(parts[1]);
    files.push({
      table, full, size: st.size, name,
      key: ok ? parts[0] : name.replace(/\.[^.]*$/, ""),
      recid: ok ? Number(parts[1].slice(1)) : null,
      field: ok ? parts[2] : null,
      orig: ok ? parts.slice(3).join("__") : name,
    });
  }
}
files.sort((a, b) => a.full.localeCompare(b.full));
console.log(`${files.length} files in ${SRC}`);

// ------------------------------------------------------------------ records
const conn = await mysql.createConnection({ uri: process.env.DATABASE_URL, charset: "utf8mb4_0900_ai_ci", dateStrings: true });
const q = async (sql, args) => (await conn.query(sql, args))[0];
const loci = new Map((await q("SELECT id, code, season_code s, area_code a FROM locus")).map((r) => [r.code, r]));
const featRows = await q("SELECT id, code, dup_no, season_code s, area_code a, feature_no no FROM feature");
const features = new Map(featRows.map((r) => [`${r.code}#${r.dup_no}`, r]));
const objRows = await q("SELECT o.id, o.object_no, o.dup_no, b.season_code s, b.area_code a FROM find_object o LEFT JOIN basket b ON b.id = o.basket_id");
const objects = new Map(objRows.map((r) => [`${r.object_no}#${r.dup_no}`, r]));
const types = new Map((await q("SELECT id, type_code FROM pottery_type")).map((r) => [r.type_code, { id: r.id, s: null, a: null }]));
const aboRows = await q("SELECT a.id, b.basket_no, b.season_code s, b.area_code a FROM archaeobotany_sample a JOIN basket b ON b.id = a.basket_id ORDER BY a.id");
const slots = new Map(); // `${entity_type}|${entity_id}|${norm(photo_ref)}` -> media id
for (const r of await q(`SELECT m.id, m.photo_ref, l.entity_type, l.entity_id FROM media m JOIN media_link l ON l.media_id = m.id
                         WHERE m.file_status = 'referenced' AND m.photo_ref IS NOT NULL`)) {
  slots.set(`${r.entity_type}|${r.entity_id}|${norm(r.photo_ref)}`, r.id);
}
const bySha = new Map((await q("SELECT id, sha256 FROM media WHERE sha256 IS NOT NULL")).map((r) => [r.sha256, r.id]));

// FileMaker record ids of records sharing one number, in creation order = dup_no order.
const recidsByKey = new Map();
for (const f of files) {
  if (f.recid == null) continue;
  const k = `${f.table}|${f.key}`;
  if (!recidsByKey.has(k)) recidsByKey.set(k, new Set());
  recidsByKey.get(k).add(f.recid);
}
const dupOf = (f) => (f.recid == null ? 0 : [...recidsByKey.get(`${f.table}|${f.key}`)].sort((a, b) => a - b).indexOf(f.recid));

function codeOf(key, kind) {
  const m = key.match(/^AZK_(\d*)_([A-Za-z]\d*)_([LF])\s*(\d+)/i);
  if (!m || m[3].toUpperCase() !== kind) return null;
  const s = m[1] ? Number(m[1].length === 4 ? m[1].slice(2) : m[1]) : null;
  return { s, a: m[2].toUpperCase(), no: Number(m[4]), code: s ? `AZK/${s}/${m[2].toUpperCase()}/${kind}${Number(m[4])}` : null };
}

function resolve(f) {
  const dup = dupOf(f);
  if (f.table === "Locus") {
    const c = codeOf(f.key, "L");
    return c?.code ? loci.get(c.code) : null;
  }
  if (f.table === "Feature") {
    const c = codeOf(f.key, "F");
    if (!c) return null;
    if (c.code) return features.get(`${c.code}#${dup}`) ?? features.get(`${c.code}#0`);
    const cands = featRows.filter((r) => r.a === c.a && r.no === c.no); // season missing in FileMaker
    return cands.length === 1 ? cands[0] : null;
  }
  if (f.table === "Object") {
    // key = Basket Number & "-" & Serial Number; FileMaker sometimes adds spaces or ".0".
    const key = f.key.replace(/\s+/g, "");
    const i = key.indexOf("-");
    const basket = i < 0 ? key : key.slice(0, i);
    const serial = i < 0 ? "" : key.slice(i + 1).replace(/^(\d+)\.0$/, "$1").replace(/^0+(\d)/, "$1");
    const objNo = `${basket}/${serial}`;
    const hit = objects.get(`${objNo}#${dup}`) ?? objects.get(`${objNo}#0`);
    if (hit) return hit;
    // Number fields keep only the digits on CSV export: serial '1-17' was imported as 117.
    const digits = `${basket}/${serial.replace(/\D/g, "")}`;
    const any = objRows.filter((r) => r.object_no === objNo || r.object_no === `${objNo}-` || (serial && r.object_no === digits));
    return any.length ? any.sort((a, b) => a.dup_no - b.dup_no)[Math.min(dup, any.length - 1)] : null;
  }
  if (f.table === "Type") return types.get(f.key.replace(/_/g, "/")) ?? types.get(f.key);
  if (f.table === "Archaeobotany") {
    const c = aboRows.filter((r) => r.basket_no === f.key);
    return c[dup] ?? c[0] ?? null;
  }
  return null;
}

// ------------------------------------------------------------------ convert BMP / WMF
const toConvert = files.filter((f) => NEEDS_CONVERT.has(path.extname(f.name).toLowerCase()));
for (const f of toConvert) f.converted = path.join(CONVERT, `${uid(f.full)}.png`);
const pending = [];
for (const f of toConvert) if (!(await exists(f.converted))) pending.push({ src: f.full, dst: f.converted });
if (pending.length) {
  console.log(`Converting ${pending.length} BMP/WMF files to PNG (Windows System.Drawing)…`);
  await mkdir(CONVERT, { recursive: true });
  const list = path.join(CONVERT, "list.json");
  await writeFile(list, JSON.stringify(pending), "utf8");
  const r = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(root, "scripts", "convert-images.ps1"), "-ListFile", list],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  for (const line of (r.stdout ?? "").split(/\r?\n/)) {
    if (line.startsWith("FAILED")) {
      const [, src, msg] = line.split("\t");
      const f = toConvert.find((x) => x.full === src);
      issue(f?.table ?? "", f?.key ?? "", f?.field ?? "", f?.name ?? src, `could not convert to PNG: ${msg}`);
    } else if (line.trim()) console.log("  " + line.trim());
  }
  if (r.status !== 0) console.log(r.stderr);
}

// ------------------------------------------------------------------ process
const mediaRows = new Map(); // id -> row (new or updated attached media)
const links = new Map();
let done = 0, reused = 0, filled = 0, skipped = 0;
const started = Date.now();

async function processFile(f) {
  const ent = resolve(f);
  if (!ent) {
    issue(f.table, f.key, f.field ?? "", f.name, "record not found for this image; not imported");
    skipped++;
    return;
  }
  if (f.size < 64) {
    issue(f.table, f.key, f.field ?? "", f.name, `file is empty or broken (${f.size} bytes); not imported`);
    skipped++;
    return;
  }
  const etype = ENTITY[f.table];
  const seq = Math.max(1, FIELD_ORDER[f.table].indexOf(f.field) + 1);
  const sha = await sha256File(f.full);
  let id = bySha.get(sha);
  if (id) {
    reused++;
  } else {
    const slot = slots.get(`${etype}|${ent.id}|${norm(f.orig)}`);
    id = slot ?? uuidFromHex(sha);
    if (slot) filled++;
    bySha.set(sha, id);
    let ext = path.extname(f.name).toLowerCase();
    const input = f.converted ?? f.full;
    let meta;
    try {
      meta = await sharp(input, { failOn: "none" }).metadata();
    } catch (e) {
      issue(f.table, f.key, f.field ?? "", f.name, `image could not be read: ${e.message}`);
      bySha.delete(sha);
      skipped++;
      return;
    }
    if (!MIME[ext]) ext = meta.format === "jpeg" ? ".jpg" : `.${meta.format}`;
    const shard = id.slice(0, 2);
    const key = `orig/${shard}/${id}${ext}`;
    for (const d of ["orig", "web", "thumb"]) await mkdir(path.join(MEDIA, d, shard), { recursive: true });
    if (!(await exists(path.join(MEDIA, key)))) await copyFile(f.full, path.join(MEDIA, key));
    for (const [dir, px, quality] of [["web", 1600, 82], ["thumb", 400, 75]]) {
      const out = path.join(MEDIA, dir, shard, `${id}.jpg`);
      if (await exists(out)) continue;
      await sharp(input, { failOn: "none" }).rotate().resize({ width: px, height: px, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" }).jpeg({ quality, mozjpeg: true }).toFile(out);
    }
    let taken = null;
    try {
      const dto = meta.exif && exifReader(meta.exif)?.Photo?.DateTimeOriginal;
      if (dto instanceof Date && !isNaN(dto) && dto.getUTCFullYear() > 1990) taken = dto.toISOString().slice(0, 19).replace("T", " ");
    } catch { /* no usable EXIF */ }
    const rotated = (meta.orientation ?? 1) >= 5;
    mediaRows.set(id, {
      id, file_status: "attached", storage_key: key,
      kind: f.field === "Plan" ? "plan" : f.field === "Drawing" ? "drawing" : "photo",
      mime_type: MIME[ext] ?? `image/${meta.format}`, original_name: f.orig.slice(0, 255), sha256: sha, byte_size: f.size,
      width_px: (rotated ? meta.height : meta.width) ?? null, height_px: (rotated ? meta.width : meta.height) ?? null,
      season_code: ent.s ?? null, area_code: ent.a ?? null, taken_at: taken, row_version: 1,
    });
  }
  const lid = uid("ml", id, etype, ent.id);
  if (!links.has(lid)) links.set(lid, { id: lid, media_id: id, entity_type: etype, entity_id: ent.id, seq, row_version: 1 });
}

const POOL = 4;
let next = 0;
await Promise.all(Array.from({ length: POOL }, async () => {
  while (next < files.length) {
    const f = files[next++];
    try {
      await processFile(f);
    } catch (e) {
      issue(f.table, f.key, f.field ?? "", f.name, `failed: ${e.message}`);
      skipped++;
    }
    if (++done % 500 === 0) console.log(`  ${done}/${files.length}  ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
}));

// ------------------------------------------------------------------ write to the database
const cols = ["id", "file_status", "storage_key", "kind", "mime_type", "original_name", "sha256", "byte_size", "width_px",
  "height_px", "season_code", "area_code", "taken_at", "row_version"];
const upd = cols.filter((c) => c !== "id").map((c) => `${c} = VALUES(${c})`).join(", ");
await conn.beginTransaction();
try {
  const rows = [...mediaRows.values()];
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    await conn.query(`INSERT INTO media (${cols.join(",")}) VALUES ? ON DUPLICATE KEY UPDATE ${upd}`, [chunk.map((r) => cols.map((c) => r[c]))]);
  }
  const lcols = ["id", "media_id", "entity_type", "entity_id", "seq", "row_version"];
  const lrows = [...links.values()];
  for (let i = 0; i < lrows.length; i += 1000) {
    await conn.query(`INSERT IGNORE INTO media_link (${lcols.join(",")}) VALUES ?`, [lrows.slice(i, i + 1000).map((r) => lcols.map((c) => r[c]))]);
  }
  // Image order is media_link.seq alone (rearranged in the app): plans first, then photos, drawings, others,
  // each in FileMaker's field order — the same statement as migration 0006.
  await conn.query(`UPDATE media_link ml JOIN (
      SELECT l.id, ROW_NUMBER() OVER (PARTITION BY l.entity_type, l.entity_id
        ORDER BY m.file_status = 'referenced', FIELD(m.kind, 'plan', 'photo', 'drawing', 'other'), l.seq, m.original_name, l.id) AS rn
      FROM media_link l JOIN media m ON m.id = l.media_id) x ON x.id = ml.id
    SET ml.seq = x.rn`);
  await conn.query("DELETE FROM legacy_import_issue WHERE fm_table LIKE 'Images:%'");
  if (issues.length) {
    await conn.query("INSERT INTO legacy_import_issue (fm_table, fm_key, fm_field, raw_value, issue) VALUES ?",
      [issues.map(([t, k, f, v, i]) => [`Images: ${t}`.slice(0, 64), String(k).slice(0, 64), String(f).slice(0, 64), v, i.slice(0, 190)])]);
  }
  await conn.commit();
} catch (e) {
  await conn.rollback();
  throw e;
} finally {
  await conn.end();
}

const csv = ["Table,Record,Field,File,Issue", ...issues.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))].join("\r\n");
await mkdir(path.join(root, "review"), { recursive: true });
await writeFile(path.join(root, "review", "image-import-issues.csv"), "﻿" + csv, "utf8");
console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(0)} s: ${files.length} files, ${mediaRows.size} images stored ` +
  `(${filled} filled an existing photo slot), ${reused} were copies of an image already stored, ${skipped} skipped, ` +
  `${links.size} links. Issues: ${issues.length} -> review/image-import-issues.csv`);
