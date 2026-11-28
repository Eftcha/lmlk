import "server-only";
import path from "node:path";
export { isUuid } from "@/lib/ids";

// Local file storage for images (MEDIA_DIR, default ../media-store next to the app folder).
// Layout, written by scripts/import-images.mjs:
//   orig/<2 chars>/<media id>.<ext>   untouched file (media.storage_key)
//   web/<2 chars>/<media id>.jpg      longest side 1600 px
//   thumb/<2 chars>/<media id>.jpg    longest side 400 px
// On Railway this moves to a bucket; only this module needs to change.
export const VARIANTS = ["thumb", "web", "orig"] as const;
export type Variant = (typeof VARIANTS)[number];

export function mediaDir(): string {
  // Decided at run time, outside the app folder: not part of the build output.
  return path.resolve(/*turbopackIgnore: true*/ process.env.MEDIA_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "..", "media-store"));
}

export function mediaFile(id: string, variant: Variant, storageKey: string | null): string | null {
  if (variant === "orig") return storageKey ? path.join(/*turbopackIgnore: true*/ mediaDir(), storageKey) : null;
  return path.join(/*turbopackIgnore: true*/ mediaDir(), variant, id.slice(0, 2), `${id}.jpg`);
}
