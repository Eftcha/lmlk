"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, ImageOff, Maximize2, Minimize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { PhotoTags } from "@/components/photo-tags";
import type { Entity } from "@/lib/permissions";

export type GalleryPhoto = { id: string; file_status: string; kind: string; original_name: string | null; photo_ref: string | null; caption?: string | null; width_px: number | null; height_px: number | null };

/** Grid of thumbnails; clicking one opens the image viewer. `max` shows only the first n (with a "+n" tile). */
/** `record`: the record whose page this is (marked among the image's tags in the viewer). */
export function Gallery({ photos, max, moreHref, record }: { photos: GalleryPhoto[]; max?: number; moreHref?: string; record?: { entity: Entity; id: string } }) {
  const attached = photos.filter((p) => p.file_status === "attached");
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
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
                <div className="truncate border-t bg-card px-2 py-1.5 text-xs" title={[p.caption, p.original_name].filter(Boolean).join(" — ")}>{p.caption || p.original_name}</div>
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
      {open !== null && attached.length > 0 && <Lightbox photos={attached} start={open} onClose={close} record={record} />}
    </>
  );
}

const BOX_KEY = "azk.viewer.box";
type Box = { x: number; y: number; w: number; h: number };
const MIN_W = 300, MIN_H = 240;

/** Keep the window on screen (after the browser is resized, or with a position remembered from a bigger screen). */
function clampBox(b: Box): Box {
  const vw = window.innerWidth, vh = window.innerHeight;
  const w = Math.min(Math.max(b.w, MIN_W), vw - 16), h = Math.min(Math.max(b.h, MIN_H), vh - 16);
  return { w, h, x: Math.min(Math.max(b.x, 8), vw - w - 8), y: Math.min(Math.max(b.y, 8), vh - h - 8) };
}
function initialBox(): Box {
  try {
    const saved = JSON.parse(localStorage.getItem(BOX_KEY) ?? "null") as Box | null;
    if (saved && [saved.x, saved.y, saved.w, saved.h].every(Number.isFinite)) return clampBox(saved);
  } catch { /* private window */ }
  const w = Math.min(680, Math.round(window.innerWidth * 0.45)), h = Math.min(560, Math.round(window.innerHeight * 0.7));
  return clampBox({ w, h, x: window.innerWidth - w - 24, y: 88 }); // right side: the record's text stays readable on the left
}
/** A floating window needs room and a mouse; phones and tablets get the full-screen viewer. */
const canFloat = () => window.matchMedia("(min-width: 768px) and (pointer: fine)").matches;

/**
 * Image viewer. On a computer it opens as a floating window over the right side of the page: drag it by its
 * title bar, resize it from the corner, and keep reading or editing the record beside it; the ⤢ button switches
 * to full screen. On phones and tablets it is always full screen. Arrows or swipe move between images,
 * clicking the image zooms (drag to pan), Esc closes.
 */
function Lightbox({ photos, start, onClose, record }: { photos: GalleryPhoto[]; start: number; onClose: () => void; record?: { entity: Entity; id: string } }) {
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [floatable] = useState(canFloat);
  const [full, setFull] = useState(() => !floatable);
  const [box, setBox] = useState<Box>(initialBox);
  const rootRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; px: number; py: number } | null>(null);
  // After a change on the page (an image taken off this record) the list may be shorter than before.
  const p = photos[Math.min(i, photos.length - 1)];
  const go = useCallback((d: number) => {
    setZoom(false);
    setPan({ x: 0, y: 0 });
    setI((v) => (v + d + photos.length) % photos.length);
  }, [photos.length]);

  // Only one viewer at a time (the side column and the Images tab each have a gallery).
  useEffect(() => {
    const me = Symbol("viewer");
    const onOther = (e: Event) => { if ((e as CustomEvent).detail !== me) onClose(); };
    window.dispatchEvent(new CustomEvent("tellbook:viewer", { detail: me }));
    window.addEventListener("tellbook:viewer", onOther);
    return () => window.removeEventListener("tellbook:viewer", onOther);
  }, [onClose]);

  // Esc always closes. Full screen covers the page, so the arrows are the viewer's; in the floating window
  // they work while it has focus (onKeyDown below) and otherwise stay with the record's previous / next.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === "Escape") {
        if (!document.querySelector("[role='dialog'][data-state='open']")) onClose();
        return;
      }
      if (!full) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    };
    window.addEventListener("keydown", onKey);
    if (!full) return () => window.removeEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [go, onClose, full]);

  useEffect(() => { rootRef.current?.focus({ preventScroll: true }); }, [full]);

  // Keep the floating window on screen when the browser window changes size.
  useEffect(() => {
    const onResize = () => setBox((b) => clampBox(b));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Preload the neighbours so moving is instant.
  useEffect(() => {
    for (const d of [1, -1]) {
      const n = photos[(i + d + photos.length) % photos.length];
      if (n) new Image().src = `/media/${n.id}/web`;
    }
  }, [i, photos]);

  // Moving the window (title bar) and resizing it (corner); the place is remembered on this device.
  const startMove = (e: React.PointerEvent, mode: "move" | "size") => {
    if (full || e.button !== 0) return;
    if (mode === "move" && (e.target as HTMLElement).closest("button, a")) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, b0 = box;
    let last = b0;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      last = clampBox(mode === "move" ? { ...b0, x: b0.x + dx, y: b0.y + dy } : { ...b0, w: b0.w + dx, h: b0.h + dy });
      setBox(last);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      try { localStorage.setItem(BOX_KEY, JSON.stringify(last)); } catch { /* private window */ }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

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
  // Floating window with focus: arrows move between images and never reach the record's own paging.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (full || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    if ((e.target as HTMLElement).closest("input, textarea")) return;
    e.preventDefault();
    e.stopPropagation();
    go(e.key === "ArrowRight" ? 1 : -1);
  };

  const btn = cn("flex shrink-0 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20",
    full ? "size-10 pointer-coarse:size-12" : "size-8");
  const icon = full ? "size-5" : "size-4";
  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal={full}
      aria-label="Image viewer"
      data-image-viewer=""
      data-modal={full ? "true" : "false"}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={full ? undefined : { left: box.x, top: box.y, width: box.w, height: box.h }}
      className={cn(
        "fixed flex flex-col text-white outline-none animate-in fade-in-0",
        full ? "inset-0 z-50 bg-black" : "z-40 overflow-hidden rounded-xl bg-neutral-950 shadow-2xl ring-1 ring-black/40",
      )}
    >
      <div
        onPointerDown={(e) => startMove(e, "move")}
        className={cn("flex items-center gap-2", full ? "p-3" : "cursor-move select-none border-b border-white/10 px-2.5 py-1.5")}
        title={full ? undefined : "Drag to move"}
      >
        <span className="min-w-0 flex-1 truncate text-sm">
          <span className="text-white/60 tabular-nums">{i + 1} / {photos.length}</span>
          <span className="ml-3">{p.original_name}</span>
          {p.caption && <span className="ml-2 text-white/70">— {p.caption}</span>}
          {p.kind !== "photo" && <span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 text-xs capitalize">{p.kind}</span>}
        </span>
        <button className={btn} onClick={() => { setPan({ x: 0, y: 0 }); setOrigin("50% 50%"); setZoom((z) => !z); }} aria-label={zoom ? "Zoom out" : "Zoom in"} title={zoom ? "Zoom out" : "Zoom in"}>
          {zoom ? <ZoomOut className={icon} /> : <ZoomIn className={icon} />}
        </button>
        <a className={btn} href={`/media/${p.id}/orig`} target="_blank" rel="noreferrer" aria-label="Open the original file" title="Original file">
          <Download className={icon} />
        </a>
        {floatable && (
          <button className={btn} onClick={() => setFull((f) => !f)} aria-label={full ? "Window next to the record" : "Full screen"} title={full ? "Window next to the record" : "Full screen"}>
            {full ? <Minimize2 className={icon} /> : <Maximize2 className={icon} />}
          </button>
        )}
        <button className={btn} onClick={onClose} aria-label="Close" title="Close (Esc)"><X className={icon} /></button>
      </div>
      <div className={cn("relative flex min-h-0 flex-1 items-center justify-center overflow-hidden", full ? "px-2 pb-4" : "p-1")}>
        {photos.length > 1 && (
          <button className={cn(btn, "absolute left-2 z-10")} onClick={() => go(-1)} aria-label="Previous image" title="Previous image (←)">
            <ChevronLeft className={full ? "size-6" : "size-5"} />
          </button>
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
          <button className={cn(btn, "absolute right-2 z-10")} onClick={() => go(1)} aria-label="Next image" title="Next image (→)">
            <ChevronRight className={full ? "size-6" : "size-5"} />
          </button>
        )}
      </div>
      <PhotoTags key={p.id} mediaId={p.id} current={record} />
      {!full && (
        <div onPointerDown={(e) => startMove(e, "size")} className="absolute bottom-0 right-0 size-5 cursor-nwse-resize" title="Drag to resize" aria-hidden>
          <svg viewBox="0 0 20 20" className="size-5 text-white/40"><path d="M18 8v10H8M18 13v5h-5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </div>
      )}
    </div>,
    document.body,
  );
}
