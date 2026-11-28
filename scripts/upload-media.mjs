// Copies the image files (MEDIA_DIR: orig/, web/, thumb/) to the S3-compatible bucket that the
// deployed app reads from. Files already in the bucket are skipped, so it can be stopped and re-run.
//
//   npm run railway:upload-media            (reads .env.railway: S3_BUCKET, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY)
//   npm run railway:upload-media -- --dry   (only counts what would be uploaded)
//   npm run railway:upload-media -- --parallel=64   (files sent at once; default 32)
import { readdir, readFile, stat } from "node:fs/promises";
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
let next = 0, shown = 0;
// Many small files: the wait per request, not the line speed, limits the rate, so send many at once.
const parallel = Number(process.argv.find((a) => a.startsWith("--parallel="))?.slice(11)) || 32;
// Large files share the upload line: only a few at once, or each gets too slow and the connection drops.
const BIG = 5e6;
let bigFree = 4;
const bigWaiting = [];
const takeBig = () => (bigFree > 0 ? (bigFree--, Promise.resolve()) : new Promise((r) => bigWaiting.push(r)));
const giveBig = () => { const w = bigWaiting.shift(); if (w) w(); else bigFree++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function upload(f) {
  // Sent from memory (not streamed from disk) so a dropped connection can be retried.
  const Body = await readFile(f.full);
  for (let attempt = 1; ; attempt++) {
    try {
      await s3.send(new PutObjectCommand({
        Bucket, Key: f.key, Body, ContentLength: f.size,
        ContentType: TYPES[path.extname(f.key).toLowerCase()] ?? "application/octet-stream",
      }));
      return;
    } catch (e) {
      if (attempt >= 4) throw e;
      await sleep(3000 * attempt);
    }
  }
}

function progress(force = false) {
  if (!force && Date.now() - shown < 2000) return;
  shown = Date.now();
  const s = (Date.now() - started) / 1000;
  process.stdout.write(`\r  ${done}/${todo.length} files, ${(sent / 1e9).toFixed(2)} of ${(bytes / 1e9).toFixed(2)} GB, ${(sent / 1e6 / s).toFixed(1)} MB/s, ${failed} failed   `);
}

await Promise.all(Array.from({ length: parallel }, async () => {
  while (next < todo.length) {
    const f = todo[next++];
    const big = f.size > BIG;
    if (big) await takeBig();
    try {
      await upload(f);
      sent += f.size;
    } catch (e) {
      failed++;
      console.error(`\n  failed ${f.key}: ${e.message.split("\n")[0]}`);
    } finally {
      if (big) giveBig();
    }
    done++;
    progress();
  }
}));
progress(true);
console.log(`\nDone: ${done - failed} uploaded, ${failed} failed${failed ? " — run again to retry them" : ""}.`);
