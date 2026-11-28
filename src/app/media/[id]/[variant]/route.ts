import { readFile } from "node:fs/promises";
import type { RowDataPacket } from "mysql2/promise";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isUuid, mediaFile, mediaKey, signedMediaUrl, usesBucket, VARIANTS, type Variant } from "@/lib/media";

// GET /media/<media id>/<thumb|web|orig> — an image, for signed-in team members only.
// Local folder: the file is sent directly. Bucket: a one-hour link to the file is returned as a redirect.
export async function GET(_req: Request, ctx: RouteContext<"/media/[id]/[variant]">) {
  if (!(await currentUser())) return new Response("Sign in first", { status: 401 });
  const { id, variant } = await ctx.params;
  if (!isUuid(id) || !VARIANTS.includes(variant as Variant)) return new Response("Not found", { status: 404 });

  const [rows] = await db().query<RowDataPacket[]>(
    "SELECT storage_key, mime_type, original_name FROM media WHERE id = ? AND file_status = 'attached' AND deleted_at IS NULL",
    [id],
  );
  if (!rows.length) return new Response("Not found", { status: 404 });
  const m = rows[0];
  const contentType = variant === "orig" ? (m.mime_type ?? "application/octet-stream") : "image/jpeg";
  const filename = variant === "orig" ? (m.original_name as string | null) : null;

  if (usesBucket()) {
    const key = mediaKey(id, variant as Variant, m.storage_key);
    if (!key) return new Response("Not found", { status: 404 });
    const url = await signedMediaUrl(key, { contentType, filename });
    // The browser may reuse this redirect for a while; the link itself stays valid for an hour.
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, max-age=1800" } });
  }

  const file = mediaFile(id, variant as Variant, m.storage_key);
  if (!file) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(file);
    const headers: Record<string, string> = { "Content-Type": contentType, "Cache-Control": "private, max-age=86400" };
    if (filename) headers["Content-Disposition"] = `inline; filename*=UTF-8''${encodeURIComponent(filename)}`;
    return new Response(body, { headers });
  } catch {
    return new Response("File missing", { status: 404 });
  }
}
