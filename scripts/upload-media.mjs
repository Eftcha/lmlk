// Copies the image files (MEDIA_DIR: orig/, web/, thumb/) to the S3-compatible bucket that the
// deployed app reads from. Files already in the bucket are skipped, so it can be stopped and re-run.
//
//   npm run railway:upload-media            (reads .env.railway: S3_BUCKET, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY)
//   npm run railway:upload-media -- --dry   (only counts what would be uploaded)
//   npm run railway:upload-media -- --parallel=64   (files sent at once; default 32)
import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MEDIA = path.resolve(process.env.MEDIA_DIR ?? path.join(root, "..", "media-store"));
const dry = process.argv.includes("--dry");
for (const v of ["S3_BUCKET", "S3_ENDPOINT", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]) {
  if (!process.env[v]) {
    console.error(`${v} is not set. Put the bucket's details in .env.railway (see README, "Deploy on Railway").`);
    process.exit(1);
  }
}
const s3 = new S3Client({
  region: process.env.S3_REGION || "auto",
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY },
  // Plain uploads: the SDK's default extra checksums send files "aws-chunked", which not every
  // S3-compatible store strips again (the browser then cannot show the image).
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});
const Bucket = process.env.S3_BUCKET;
const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".bmp": "image/bmp", ".wmf": "image/wmf",
  ".emf": "image/emf", ".tif": "image/tiff", ".tiff": "image/tiff", ".gif": "image/gif" };

async function* walk(dir, prefix) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const key = `${prefix}/${e.name}`;
    if (e.isDirectory()) yield* walk(full, key);
    else yield { full, key };
  }
}

console.log(`Listing what is already in bucket "${Bucket}"…`);
const have = new Set();
let token;
do {
  const r = await s3.send(new ListObjectsV2Command({ Bucket, ContinuationToken: token }));
  for (const o of r.Contents ?? []) have.add(o.Key);
  token = r.IsTruncated ? r.NextContinuationToken : undefined;
} while (token);
console.log(`  ${have.size} files already there`);

const todo = [];
let bytes = 0;
for (const top of ["thumb", "web", "orig"]) { // small files first: lists look right sooner
  for await (const f of walk(path.join(MEDIA, top), top)) {
    if (have.has(f.key)) continue;
    const size = (await stat(f.full)).size;
    todo.push({ ...f, size });
    bytes += size;
  }
}
console.log(`${todo.length} files to upload (${(bytes / 1e9).toFixed(2)} GB)${dry ? " — dry run, nothing sent" : ""}`);
if (dry || !todo.length) process.exit(0);

let done = 0, sent = 0, failed = 0;
const started = Date.now();
let next = 0;
// Many small files: the wait per request, not the line speed, limits the rate, so send many at once.
const parallel = Number(process.argv.find((a) => a.startsWith("--parallel="))?.slice(11)) || 32;
await Promise.all(Array.from({ length: parallel }, async () => {
  while (next < todo.length) {
    const f = todo[next++];
    try {
      await s3.send(new PutObjectCommand({
        Bucket, Key: f.key, Body: createReadStream(f.full), ContentLength: f.size,
        ContentType: TYPES[path.extname(f.key).toLowerCase()] ?? "application/octet-stream",
      }));
      sent += f.size;
    } catch (e) {
      failed++;
      console.error(`\n  failed ${f.key}: ${e.message}`);
    }
    if (++done % 200 === 0 || done === todo.length) {
      const s = (Date.now() - started) / 1000;
      process.stdout.write(`\r  ${done}/${todo.length} files, ${(sent / 1e9).toFixed(2)} GB, ${(sent / 1e6 / s).toFixed(1)} MB/s   `);
    }
  }
}));
console.log(`\nDone: ${done - failed} uploaded, ${failed} failed${failed ? " — run again to retry them" : ""}.`);
