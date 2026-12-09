"use server";

import { refresh } from "next/cache";
import { currentUser, requirePermission } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import type { Entity } from "@/lib/permissions";
import { tagPhoto as tag } from "@/lib/photo-tags";
import { deletePhoto as del, movePhoto as move, removePhoto as remove } from "@/lib/photos";

// Rearranging and removing a record's images (Images tab), and tags (image viewer). Adding images goes through
// /api/media/upload.

const ENTITIES: Entity[] = ["locus", "feature", "basket", "object", "pottery_type", "archaeobotany"];
export type PhotoResult = { ok: true } | { ok: false; error: string };

async function run(entity: Entity, id: string, mediaId: string, act: (u: Awaited<ReturnType<typeof requirePermission>>) => Promise<string | null>): Promise<PhotoResult> {
  if (!ENTITIES.includes(entity) || !isUuid(id) || !isUuid(mediaId)) return { ok: false, error: "Unknown image." };
  let user;
  try {
    user = await requirePermission("edit", entity, id);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const error = await act(user);
  if (error) return { ok: false, error };
  refresh();
  return { ok: true };
}

export async function removePhoto(entity: Entity, id: string, mediaId: string): Promise<PhotoResult> {
  return run(entity, id, mediaId, (u) => remove(u, entity, id, mediaId));
}

export async function movePhoto(entity: Entity, id: string, mediaId: string, dir: -1 | 1): Promise<PhotoResult> {
  return run(entity, id, mediaId, (u) => move(u, entity, id, mediaId, dir === -1 ? -1 : 1));
}

/** Puts an image on one more record (a tag). Needs permission to edit that record. */
export async function tagPhoto(mediaId: string, entity: Entity, id: string): Promise<PhotoResult> {
  return run(entity, id, mediaId, (u) => tag(u, mediaId, entity, id));
}

/** Deletes an image from every record it is on. Needs permission to edit all of them (checked in photos.ts). */
export async function deletePhoto(mediaId: string): Promise<PhotoResult> {
  if (!isUuid(mediaId)) return { ok: false, error: "Unknown image." };
  const user = await currentUser();
  if (!user) return { ok: false, error: "You are not signed in. Sign in again and retry." };
  const error = await del(user, mediaId);
  if (error) return { ok: false, error };
  refresh();
  return { ok: true };
}

/** Takes an image off one record (the tag); the image stays on its other records. */
export async function untagPhoto(mediaId: string, entity: Entity, id: string): Promise<PhotoResult> {
  return run(entity, id, mediaId, (u) => remove(u, entity, id, mediaId));
}
