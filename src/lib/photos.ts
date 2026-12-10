import "server-only";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import sharp from "sharp";
import exifReader from "exif-reader";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { putMediaObject } from "@/lib/media";
import { AREA_BOUND, can, type Entity } from "@/lib/permissions";
import { recordAreas } from "@/lib/record-area";

// Images added to a record from the app (camera, phone gallery, files on a computer). Stored like the images
// imported from FileMaker (see media.ts): the untouched file in orig/, a 1600 px JPEG in web/, a 400 px JPEG in
// thumb/. A file already stored (same contents) is linked again instead of stored twice. File names are never
// matched to the photo names FileMaker recorded ("IMG_7393", shown as "not attached yet"): cameras and memory
// cards reuse the same numbers, and the import shares one such name between all records of a season that use it,
// so a match by name could put the wrong photo on several records. An upload is always a new image.

export const MAX_UPLOAD_MB = 30;
export const PHOTO_KINDS = ["photo", "plan", "drawing", "other"] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

type Row = RowDataPacket & Record<string, unknown>;

/** Image formats kept as uploaded: extension and MIME type of the original file. */
const FORMATS: Record<string, [string, string]> = {
  jpeg: [".jpg", "image/jpeg"], png: [".png", "image/png"], webp: [".webp", "image/webp"], tiff: [".tif", "image/tiff"],
  gif: [".gif", "image/gif"], heif: [".heic", "image/heic"], avif: [".avif", "image/avif"],
};

/** The table of a record and how to find its season and area (stored with the image, as for imported ones). */
const OWNER: Record<Entity, string> = {
  locus: "SELECT id, season_code, area_code FROM locus WHERE id = ? FOR UPDATE",
  feature: "SELECT id, season_code, area_code FROM feature WHERE id = ? FOR UPDATE",
  basket: "SELECT id, season_code, area_code FROM basket WHERE id = ? FOR UPDATE",
  object: "SELECT o.id, b.season_code, b.area_code FROM find_object o LEFT JOIN basket b ON b.id = o.basket_id WHERE o.id = ? FOR UPDATE",
  pottery_type: "SELECT id, NULL season_code, NULL area_code FROM pottery_type WHERE id = ? FOR UPDATE",
  archaeobotany: "SELECT a.id, b.season_code, b.area_code FROM archaeobotany_sample a JOIN basket b ON b.id = a.basket_id WHERE a.id = ? FOR UPDATE",
};

export type UploadResult =
  | { ok: true; how: "added" | "linked" | "already"; name: string }
  | { ok: false; error: string };

const fail = (error: string): UploadResult => ({ ok: false, error });

async function log(conn: PoolConnection, entity: Entity, id: string, value: string, user: User) {
  await conn.query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES (?, ?, 'images', NULL, ?, ?)",
    [entity, id, value.slice(0, 2000), user.id]);
}

/** Adds one uploaded file to a record. The caller has checked that `user` may edit this kind of record. */
export async function addPhoto(user: User, entity: Entity, entityId: string, file: { name: string; bytes: Buffer }, kind: PhotoKind, caption: string): Promise<UploadResult> {
  const name = path.basename(file.name || "image").slice(0, 255);
  if (!file.bytes.length) return fail(`${name}: the file is empty.`);
  if (file.bytes.length > MAX_UPLOAD_MB * 1024 * 1024) return fail(`${name}: larger than ${MAX_UPLOAD_MB} MB.`);

  // Read it as an image and make the two copies first: a file that is not a readable image never reaches the database.
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>, web: Buffer, thumb: Buffer;
  try {
    meta = await sharp(file.bytes, { failOn: "none" }).metadata();
    if (!meta.format || !FORMATS[meta.format]) throw new Error(`format ${meta.format ?? "unknown"}`);
    const copy = (px: number, quality: number) => sharp(file.bytes, { failOn: "none" }).rotate()
      .resize({ width: px, height: px, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality, mozjpeg: true }).toBuffer();
    [web, thumb] = await Promise.all([copy(1600, 82), copy(400, 75)]);
  } catch {
    return fail(`${name}: not an image Tellbook can read. Use JPEG, PNG, TIFF or WebP (on an iPhone, choose "Most Compatible" in Settings › Camera › Formats).`);
  }
  const [ext, mime] = FORMATS[meta.format];
  const sha = createHash("sha256").update(file.bytes).digest("hex");
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = (rotated ? meta.height : meta.width) ?? null, height = (rotated ? meta.width : meta.height) ?? null;
  let takenAt: string | null = null;
  try {
    const dto = meta.exif && exifReader(meta.exif)?.Photo?.DateTimeOriginal;
    if (dto instanceof Date && !isNaN(dto.getTime()) && dto.getUTCFullYear() > 1990) takenAt = dto.toISOString().slice(0, 19).replace("T", " ");
  } catch { /* no usable date in the file */ }

  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const [[owner]] = await conn.query<Row[]>(OWNER[entity], [entityId]);
    if (!owner) throw new Error("This record no longer exists.");
    const [links] = await conn.query<Row[]>(
      `SELECT l.id, l.media_id, l.seq, l.deleted_at
         FROM media_link l JOIN media m ON m.id = l.media_id WHERE l.entity_type = ? AND l.entity_id = ?`, [entity, entityId]);
    const live = links.filter((l) => !l.deleted_at);
    const nextSeq = Math.max(0, ...live.map((l) => Number(l.seq))) + 1;
    if (nextSeq > 250) throw new Error("This record already has too many images.");

    // 1. The same file is already stored (on this record or another): link it, don't store it twice.
    const [[same]] = await conn.query<Row[]>("SELECT id FROM media WHERE sha256 = ? AND file_status = 'attached' AND deleted_at IS NULL LIMIT 1", [sha]);
    if (same) {
      const mine = links.find((l) => l.media_id === same.id);
      if (mine && !mine.deleted_at) { await conn.rollback(); return { ok: true, how: "already", name }; }
      if (mine) await conn.query("UPDATE media_link SET deleted_at = NULL, seq = ?, row_version = row_version + 1 WHERE id = ?", [nextSeq, mine.id]);
      else await conn.query("INSERT INTO media_link (id, media_id, entity_type, entity_id, seq, row_version) VALUES (?, ?, ?, ?, ?, 1)", [randomUUID(), same.id, entity, entityId, nextSeq]);
      await log(conn, entity, entityId, `added ${name}`, user);
      await conn.commit();
      return { ok: true, how: "linked", name };
    }

    // 2. A new image.
    const id = randomUUID();
    const shard = id.slice(0, 2), key = `orig/${shard}/${id}${ext}`;
    await Promise.all([
      putMediaObject(key, file.bytes, mime),
      putMediaObject(`web/${shard}/${id}.jpg`, web, "image/jpeg"),
      putMediaObject(`thumb/${shard}/${id}.jpg`, thumb, "image/jpeg"),
    ]);
    await conn.query(
      `INSERT INTO media (id, file_status, storage_key, kind, mime_type, original_name, sha256, byte_size, width_px, height_px, caption,
         season_code, area_code, taken_at, uploaded_by, row_version) VALUES (?, 'attached', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [id, key, kind, mime, name, sha, file.bytes.length, width, height, caption || null, owner.season_code ?? null, owner.area_code ?? null, takenAt, user.id]);
    await conn.query("INSERT INTO media_link (id, media_id, entity_type, entity_id, seq, row_version) VALUES (?, ?, ?, ?, ?, 1)",
      [randomUUID(), id, entity, entityId, nextSeq]);
    await log(conn, entity, entityId, `added ${name}${kind !== "photo" ? ` (${kind})` : ""}`, user);
    await conn.commit();
    return { ok: true, how: "added", name };
  } catch (e) {
    await conn.rollback();
    return fail(`${name}: ${(e as Error).message}`);
  } finally {
    conn.release();
  }
}

/** The record's images in display order (attached first, then FileMaker names not attached yet). */
async function orderedLinks(conn: PoolConnection, entity: Entity, entityId: string) {
  const [rows] = await conn.query<Row[]>(
    `SELECT l.id, l.media_id, m.file_status, m.original_name FROM media_link l JOIN media m ON m.id = l.media_id
      WHERE l.entity_type = ? AND l.entity_id = ? AND l.deleted_at IS NULL AND m.deleted_at IS NULL
      ORDER BY m.file_status = 'referenced', l.seq, m.original_name, l.id FOR UPDATE`, [entity, entityId]);
  return rows;
}

/**
 * Deletes an image: it disappears from every record it is on, and each of those records' History says so. Only for
 * someone who may edit all of those records (otherwise: take it off your own record). Marked deleted, not erased:
 * the files stay in storage, so an admin can bring it back in the database if it was a mistake.
 */
export async function deletePhoto(user: User, mediaId: string): Promise<string | null> {
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const [[m]] = await conn.query<Row[]>("SELECT original_name FROM media WHERE id = ? AND file_status = 'attached' AND deleted_at IS NULL FOR UPDATE", [mediaId]);
    if (!m) throw new Error("This image was already deleted.");
    const [links] = await conn.query<Row[]>("SELECT id, entity_type, entity_id FROM media_link WHERE media_id = ? AND deleted_at IS NULL FOR UPDATE", [mediaId]);
    if (!PHOTO_EDITORS.some((e) => can(user, "edit", e)) || !(await mayEditAll(user, links, conn))) {
      throw new Error("This image is also on records you cannot change, so you cannot delete it. You can take it off your own record instead.");
    }
    await conn.query("UPDATE media SET deleted_at = CURRENT_TIMESTAMP(3), row_version = row_version + 1 WHERE id = ?", [mediaId]);
    await conn.query("UPDATE media_link SET deleted_at = CURRENT_TIMESTAMP(3), row_version = row_version + 1 WHERE media_id = ? AND deleted_at IS NULL", [mediaId]);
    for (const l of links) await log(conn, l.entity_type as Entity, String(l.entity_id), `deleted ${String(m.original_name ?? "image")}`, user);
    await conn.commit();
    return null;
  } catch (e) {
    await conn.rollback();
    return (e as Error).message;
  } finally {
    conn.release();
  }
}

const PHOTO_EDITORS: Entity[] = ["locus", "feature", "basket", "object", "pottery_type", "archaeobotany"];

/** May this person change every one of these records (their role, and their areas)? */
export async function mayEditAll(user: User, links: Record<string, unknown>[], conn?: PoolConnection): Promise<boolean> {
  for (const e of new Set(links.map((l) => l.entity_type as Entity))) {
    const ids = links.filter((l) => l.entity_type === e).map((l) => String(l.entity_id));
    if (!can(user, "edit", e)) return false;
    if (!user.areas.length || !AREA_BOUND.includes(e)) continue;
    const areas = await recordAreas(e, ids, conn);
    if (ids.some((id) => !can(user, "edit", e, areas.get(id) ?? null))) return false;
  }
  return true;
}

/** Takes an image off a record (the file is kept, and the change is in the record's history). */
export async function removePhoto(user: User, entity: Entity, entityId: string, mediaId: string): Promise<string | null> {
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const rows = await orderedLinks(conn, entity, entityId);
    const link = rows.find((r) => r.media_id === mediaId);
    if (!link) throw new Error("This image is no longer on the record.");
    await conn.query("UPDATE media_link SET deleted_at = CURRENT_TIMESTAMP(3), row_version = row_version + 1 WHERE id = ?", [link.id]);
    await log(conn, entity, entityId, `removed ${String(link.original_name ?? "image")}`, user);
    await conn.commit();
    return null;
  } catch (e) {
    await conn.rollback();
    return (e as Error).message;
  } finally {
    conn.release();
  }
}

/** Moves an image one place earlier (-1) or later (+1); the first image is the one shown on lists and cards. */
export async function movePhoto(user: User, entity: Entity, entityId: string, mediaId: string, dir: -1 | 1): Promise<string | null> {
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const rows = await orderedLinks(conn, entity, entityId);
    const i = rows.findIndex((r) => r.media_id === mediaId);
    const j = i + dir;
    if (i < 0) throw new Error("This image is no longer on the record.");
    if (j < 0 || j >= rows.length || rows[j].file_status !== "attached") { await conn.rollback(); return null; }
    [rows[i], rows[j]] = [rows[j], rows[i]];
    for (const [n, r] of rows.entries()) await conn.query("UPDATE media_link SET seq = ?, row_version = row_version + 1 WHERE id = ?", [n + 1, r.id]);
    await log(conn, entity, entityId, `moved ${String(rows[j].original_name ?? "image")} to place ${j + 1}`, user);
    await conn.commit();
    return null;
  } catch (e) {
    await conn.rollback();
    return (e as Error).message;
  } finally {
    conn.release();
  }
}
