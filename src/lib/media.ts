import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
export { isUuid } from "@/lib/ids";

// Where image files live. Both stores use the same layout (written by scripts/import-images.mjs,
// copied to a bucket by scripts/upload-media.mjs):
//   orig/<2 chars>/<media id>.<ext>   untouched file (media.storage_key)
//   web/<2 chars>/<media id>.jpg      longest side 1600 px
//   thumb/<2 chars>/<media id>.jpg    longest side 400 px
//
// - Local folder (development): MEDIA_DIR, default ../media-store next to the app folder.
// - S3-compatible bucket (Railway Bucket, Cloudflare R2, …): set S3_BUCKET, S3_ENDPOINT,
//   S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY (and S3_REGION if the provider needs one).
//   The app checks sign-in, then sends the browser a link to the file that expires after an hour.
export const VARIANTS = ["thumb", "web", "orig"] as const;
export type Variant = (typeof VARIANTS)[number];

export function mediaKey(id: string, variant: Variant, storageKey: string | null): string | null {
  if (variant === "orig") return storageKey;
  return `${variant}/${id.slice(0, 2)}/${id}.jpg`;
}

// ------------------------------------------------------------------ local folder
export function mediaDir(): string {
  // Decided at run time, outside the app folder: not part of the build output.
  return path.resolve(/*turbopackIgnore: true*/ process.env.MEDIA_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "..", "media-store"));
}

export function mediaFile(id: string, variant: Variant, storageKey: string | null): string | null {
  const key = mediaKey(id, variant, storageKey);
  return key ? path.join(/*turbopackIgnore: true*/ mediaDir(), key) : null;
}

// ------------------------------------------------------------------ bucket
export const usesBucket = () => !!process.env.S3_BUCKET;

let client: S3Client | null = null;
function s3(): S3Client {
  client ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
    // Only the checksums S3 itself requires: keeps links plain for every S3-compatible store.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

/** A short-lived link to a file in the bucket (only handed out after the sign-in check). */
export function signedMediaUrl(key: string, opts: { contentType?: string; filename?: string | null } = {}) {
  return getSignedUrl(s3(), new GetObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key,
    ResponseContentType: opts.contentType,
    ResponseContentDisposition: opts.filename ? `inline; filename*=UTF-8''${encodeURIComponent(opts.filename)}` : undefined,
  }), { expiresIn: 3600 });
}

/** Saves one file (an upload and its web / thumb copies) under `key`, in the bucket or the local folder. */
export async function putMediaObject(key: string, body: Buffer, contentType: string): Promise<void> {
  if (usesBucket()) {
    await s3().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
    return;
  }
  const file = path.join(/*turbopackIgnore: true*/ mediaDir(), key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}
