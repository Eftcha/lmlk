"use client";

import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { deletePhoto, movePhoto, removePhoto } from "@/app/photo-actions";
import { Gallery, type GalleryPhoto } from "@/components/gallery";
import { AddPhotos } from "@/components/photo-upload";
import { Button } from "@/components/ui/button";
import type { Entity } from "@/lib/permissions";

/**
 * The Images tab. Everyone sees the gallery; those who may edit the record also get "Add photos" and
 * "Arrange", which shows each image with ← → (the first image is the one on lists and printed cards) and the bin:
 * remove it from this record (it stays on its other records), or delete the image from every record it is on.
 */
export function PhotoManager({ entity, id, photos, editable }: { entity: Entity; id: string; photos: GalleryPhoto[]; editable: boolean }) {
  const [arranging, setArranging] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const attached = photos.filter((p) => p.file_status === "attached");

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    setError(null);
    const r = await fn();
    if (!r.ok) setError(r.error ?? "That did not work. Try again.");
    setConfirm(null);
  });

  return (
    <div className="space-y-3">
      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <AddPhotos entity={entity} id={id} />
          {attached.length > 0 && (
            <Button variant={arranging ? "default" : "outline"} onClick={() => { setArranging((a) => !a); setConfirm(null); setError(null); }}>
              {arranging ? "Done arranging" : "Arrange / remove"}
            </Button>
          )}
          {arranging && <span className="text-xs text-muted-foreground">The first image is shown on lists and printed cards.</span>}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {!arranging ? (
        <Gallery photos={photos} record={{ entity, id }} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy={pending}>
          {attached.map((p, i) => (
            <li key={p.id} className="overflow-hidden rounded-lg border bg-card">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- served by our own /media route */}
                <img src={`/media/${p.id}/thumb`} alt={p.original_name ?? ""} className="aspect-square w-full bg-muted/40 object-contain" />
                <span className="absolute left-2 top-2 rounded bg-background/85 px-1.5 text-xs font-medium tabular-nums">{i + 1}</span>
              </div>
              <div className="truncate px-2 pt-1.5 text-xs" title={p.original_name ?? ""}>{p.caption || p.original_name}</div>
              {confirm === p.id ? (
                <div className="grid gap-1.5 p-2 [&>button]:h-auto [&>button]:min-h-8 [&>button]:whitespace-normal">
                  <Button size="sm" variant="outline" disabled={pending} onClick={() => act(() => removePhoto(entity, id, p.id))}
                    title="Takes the image off this record; it stays on any other record it is on">Remove from here</Button>
                  <Button size="sm" variant="destructive" disabled={pending} onClick={() => act(() => deletePhoto(p.id))}
                    title="Deletes the image: it disappears from every record it is on">Delete everywhere</Button>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirm(null)}>Cancel</Button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-1 p-2">
                  <span className="flex gap-1">
                    <Button size="icon" variant="outline" disabled={pending || i === 0} aria-label="Move earlier" title="Move earlier"
                      onClick={() => act(() => movePhoto(entity, id, p.id, -1))}><ArrowLeft /></Button>
                    <Button size="icon" variant="outline" disabled={pending || i === attached.length - 1} aria-label="Move later" title="Move later"
                      onClick={() => act(() => movePhoto(entity, id, p.id, 1))}><ArrowRight /></Button>
                  </span>
                  <Button size="icon" variant="outline" disabled={pending} aria-label="Remove or delete" title="Remove from this record, or delete the image"
                    className="text-red-700 hover:text-red-800 dark:text-red-400" onClick={() => setConfirm(p.id)}><Trash2 /></Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
