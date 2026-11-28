"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, ImageOff, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";

export type GalleryPhoto = { id: string; file_status: string; kind: string; original_name: string | null; photo_ref: string | null; width_px: number | null; height_px: number | null };

/** Grid of thumbnails; clicking one opens the full-screen viewer. `max` shows only the first n (with a "+n" tile). */
export function Gallery({ photos, max, moreHref }: { photos: GalleryPhoto[]; max?: number; moreHref?: string }) {
  const attached = photos.filter((p) => p.file_status === "attached");
  const [open, setOpen] = useState<number | null>(null);
  const shown = max ? photos.slice(0, max) : photos;
  const hidden = max ? photos.length - shown.length : 0;
  if (!photos.length) return <p className="text-sm text-muted-foreground">No images.</p>;
  return (
    <>
      <ul className={cn("grid gap-3", max ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5")}>
        {shown.map((p, i) =>
          p.file_status === "attached" ? (
            <li key={p.id} className="group overflow-hidden rounded-lg border bg-muted/40">
              <button type="button" onClick={() => setOpen(attached.indexOf(p))} className="relative block w-full" aria-label={`Open ${p.original_name ?? "image"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- served by our own /media route */}
                <img src={`/media/${p.id}/thumb`} alt={p.original_name ?? ""} loading="lazy" className="aspect-square w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]" />
                <Maximize2 className="absolute right-2 top-2 size-5 rounded bg-background/80 p-1 opacity-0 transition-opacity group-hover:opacity-100" />
                {p.kind !== "photo" && (
                  <span className="absolute left-2 top-2 rounded-md bg-accent px-1.5 py-0.5 text-xs font-medium capitalize text-accent-foreground">{p.kind}</span>
                )}
                {hidden > 0 && i === shown.length - 1 && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-lg font-semibold text-white">+{hidden}</span>
                )}
              </button>
              {!max && (
                <div className="truncate border-t bg-card px-2 py-1.5 text-xs" title={p.original_name ?? ""}>{p.original_name}</div>
              )}
            </li>
          ) : (
            <li key={p.id} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-2 text-center text-xs text-muted-foreground" title="Photo name from FileMaker; the file is not attached yet">
              <ImageOff className="size-5 opacity-60" />
              <span>Not attached yet</span>
              <span className="code break-all">{p.photo_ref}</span>
            </li>
          ),
        )}
      </ul>
      {moreHref && hidden > 0 && (
        <a href={moreHref} className="mt-2 inline-block text-xs text-link hover:underline">All {photos.length} images</a>
      )}
      {open !== null && attached.length > 0 && <Lightbox photos={attached} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Full-screen viewer: arrows / swipe to move, click to zoom (drag to pan), Esc to close. */
function Lightbox({ photos, start, onClose }: { photos: GalleryPhoto[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; moved: boolean; px: number; py: number } | null>(null);
  const p = photos[i];
  const go = useCallback((d: number) => {
    setZoom(false);
    setPan({ x: 0, y: 0 });
    setI((v) => (v + d + photos.length) % photos.length);
  }, [photos.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [go, onClose]);

  // Preload the neighbours so moving is instant.
  useEffect(() => {
    for (const d of [1, -1]) {
      const n = photos[(i + d + photos.length) % photos.length];
      if (n) new Image().src = `/media/${n.id}/web`;
    }
  }, [i, photos]);

  const down = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false, px: pan.x, py: pan.y };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true;
    if (zoom && d.moved) setPan({ x: d.px + dx, y: d.py + dy });
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!zoom && d.moved && Math.abs(dx) > 50) return go(dx < 0 ? 1 : -1); // swipe
    if (!d.moved) {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
      setPan({ x: 0, y: 0 });
      setZoom((z) => !z);
    }
  };

  const btn = "flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 pointer-coarse:size-12";
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Image viewer" className="fixed inset-0 z-50 flex flex-col bg-black text-white animate-in fade-in-0">
      <div className="flex items-center gap-2 p-3">
        <span className="min-w-0 flex-1 truncate text-sm">
          <span className="text-white/60 tabular-nums">{i + 1} / {photos.length}</span>
          <span className="ml-3">{p.original_name}</span>
          {p.kind !== "photo" && <span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 text-xs capitalize">{p.kind}</span>}
        </span>
        <button className={btn} onClick={() => { setPan({ x: 0, y: 0 }); setOrigin("50% 50%"); setZoom((z) => !z); }} aria-label={zoom ? "Zoom out" : "Zoom in"}>
          {zoom ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
        </button>
        <a className={btn} href={`/media/${p.id}/orig`} target="_blank" rel="noreferrer" aria-label="Open the original file" title="Original file">
          <Download className="size-5" />
        </a>
        <button className={btn} onClick={onClose} aria-label="Close"><X className="size-5" /></button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2 pb-4">
        {photos.length > 1 && (
          <button className={cn(btn, "absolute left-3 z-10")} onClick={() => go(-1)} aria-label="Previous image"><ChevronLeft className="size-6" /></button>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- served by our own /media route */}
        <img
          key={p.id}
          src={`/media/${p.id}/web`}
          alt={p.original_name ?? ""}
          draggable={false}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom ? 2.5 : 1})`, transformOrigin: origin }}
          className={cn("max-h-full max-w-full touch-none select-none object-contain transition-transform duration-200 animate-in fade-in-0", zoom ? "cursor-grab" : "cursor-zoom-in")}
        />
        {photos.length > 1 && (
          <button className={cn(btn, "absolute right-3 z-10")} onClick={() => go(1)} aria-label="Next image"><ChevronRight className="size-6" /></button>
        )}
      </div>
    </div>,
    document.body,
  );
}
