import { readFile } from "node:fs/promises";
import type { RowDataPacket } from "mysql2/promise";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isUuid, mediaFile, VARIANTS, type Variant } from "@/lib/media";

// GET /media/<media id>/<thumb|web|orig> — serves an image file.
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
  const file = mediaFile(id, variant as Variant, m.storage_key);
  if (!file) return new Response("Not found", { status: 404 });

  try {
    const body = await readFile(file);
    const headers: Record<string, string> = {
      "Content-Type": variant === "orig" ? (m.mime_type ?? "application/octet-stream") : "image/jpeg",
      "Cache-Control": "private, max-age=86400",
    };
    if (variant === "orig" && m.original_name) {
      headers["Content-Disposition"] = `inline; filename*=UTF-8''${encodeURIComponent(m.original_name)}`;
    }
    return new Response(body, { headers });
  } catch {
    return new Response("File missing", { status: 404 });
  }
}
