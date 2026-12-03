"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Tag, Trash2, X } from "lucide-react";
import { deletePhoto, tagPhoto, untagPhoto } from "@/app/photo-actions";
import { cn } from "@/lib/utils";
import type { Entity } from "@/lib/permissions";

type Link = { entity: Entity; id: string; label: string; href: string };
type Target = { entity: Entity; id: string; label: string; sub?: string };
type Tags = { links: Link[]; season: number | null; area: string | null; canEdit: Entity[] };

/**
 * Under the image in the viewer: the records this image is on (each a link), and for those who may edit them,
 * "+ Tag" (type L412, 24/W1/F506, 52532, 52532/50… and pick the record) and × to take the image off a record.
 */
export function PhotoTags({ mediaId, current }: { mediaId: string; current?: { entity: Entity; id: string } }) {
  const router = useRouter();
  const [tags, setTags] = useState<Tags | null>(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Target[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [version, setVersion] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/media/${mediaId}/tags`).then((r) => (r.ok ? r.json() : null)).then((t) => { if (live) setTags(t); }).catch(() => {});
    return () => { live = false; };
  }, [mediaId, version]);

  useEffect(() => {
    if (!adding || !q.trim()) return;
    const t = setTimeout(() => {
      const sp = new URLSearchParams({ q, season: String(tags?.season ?? ""), area: tags?.area ?? "" });
      fetch(`/api/media/targets?${sp}`).then((r) => r.json()).then((d) => setFound(d.targets ?? [])).catch(() => setFound([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q, adding, tags?.season, tags?.area]);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void, reload = true) => start(async () => {
    setError(null);
    const r = await fn();
    if (!r.ok) { setError(r.error ?? "That did not work."); return; }
    after?.();
    if (reload) setVersion((v) => v + 1);
    router.refresh();
  });

  const closeAdd = () => { setAdding(false); setQ(""); setFound([]); };
  if (!tags) return <div className="h-8 shrink-0" aria-hidden />;
  const isCurrent = (l: Link) => current && l.entity === current.entity && l.id === current.id;
  const tagged = new Set(tags.links.map((l) => `${l.entity}:${l.id}`));
  const shown = found.filter((t) => !tagged.has(`${t.entity}:${t.id}`));
  // Deleting takes the image off every record it is on, so only for someone who may edit all of them.
  const canDelete = tags.canEdit.length > 0 && tags.links.every((l) => tags.canEdit.includes(l.entity));
  const n = tags.links.length;

  return (
    <div className="relative shrink-0 border-t border-white/10 px-2.5 py-1.5 text-xs" onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape" && deleting) setDeleting(false); }}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Tag className="size-3.5 text-white/50" aria-label="On these records" />
        {tags.links.map((l) => (
          <span key={`${l.entity}:${l.id}`} className={cn("inline-flex items-center rounded-full bg-white/10", isCurrent(l) && "ring-1 ring-white/40")}>
            <a href={l.href} className="code px-2 py-0.5 hover:underline" title={isCurrent(l) ? "This record" : `Open ${l.label}`}>{l.label}</a>
            {tags.canEdit.includes(l.entity) && (
              <button type="button" disabled={pending} onClick={() => act(() => untagPhoto(mediaId, l.entity, l.id))}
                className="-ml-1 rounded-full p-0.5 pr-1.5 text-white/60 hover:text-white" aria-label={`Take this image off ${l.label}`} title={`Take this image off ${l.label}`}>
                <X className="size-3" />
              </button>
            )}
          </span>
        ))}
        {!tags.links.length && <span className="text-white/50">On no record</span>}
        {tags.canEdit.length > 0 && !adding && (
          <button type="button" onClick={() => { setAdding(true); setTimeout(() => input.current?.focus(), 0); }}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-white/30 px-2 py-0.5 text-white/80 hover:bg-white/10" title="Show this image on another record too">
            <Plus className="size-3" /> Tag
          </button>
        )}
        {adding && (
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} disabled={pending} placeholder="L412, 24/W1/F506, 52532…"
            onKeyDown={(e) => {
              if (e.key === "Escape") { e.preventDefault(); closeAdd(); }
              if (e.key === "Enter" && shown[0]) { e.preventDefault(); const t = shown[0]; act(() => tagPhoto(mediaId, t.entity, t.id), closeAdd); }
            }}
            onBlur={() => setTimeout(() => { if (!input.current?.matches(":focus")) closeAdd(); }, 200)}
            className="w-44 rounded-full bg-white/10 px-2.5 py-0.5 text-white outline-none placeholder:text-white/40 focus:ring-1 focus:ring-white/40" />
        )}
        {canDelete && !deleting && (
          <button type="button" disabled={pending} onClick={() => { setDeleting(true); closeAdd(); }}
            className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-white/60 hover:bg-red-500/20 hover:text-red-200" title="Delete this image from every record it is on">
            <Trash2 className="size-3.5" /> Delete
          </button>
        )}
      </div>
      {deleting && (
        <div role="alertdialog" aria-label="Delete this image" className="mt-1.5 flex flex-wrap items-center gap-2 rounded-md bg-red-500/15 px-2.5 py-1.5">
          <span className="text-white/90">
            {n > 1 ? `Delete this image? It disappears from all ${n} records it is on.` : "Delete this image? It disappears from this record."}
          </span>
          <span className="ml-auto flex gap-1.5">
            <button type="button" disabled={pending} autoFocus onClick={() => act(() => deletePhoto(mediaId), () => setDeleting(false), false)}
              className="rounded-md bg-red-600 px-2.5 py-0.5 font-medium text-white hover:bg-red-700 disabled:opacity-60">Delete image</button>
            <button type="button" disabled={pending} onClick={() => setDeleting(false)}
              className="rounded-md border border-white/30 px-2.5 py-0.5 text-white/90 hover:bg-white/10">Cancel</button>
          </span>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-red-300">{error}</p>}
      {adding && q.trim() && (
        <ul className="absolute bottom-full left-2 z-10 mb-1 max-h-64 w-72 overflow-y-auto rounded-lg bg-neutral-900 py-1 shadow-xl ring-1 ring-white/15">
          {shown.length ? shown.map((t) => (
            <li key={`${t.entity}:${t.id}`}>
              <button type="button" disabled={pending} onMouseDown={(e) => e.preventDefault()} onClick={() => act(() => tagPhoto(mediaId, t.entity, t.id), closeAdd)}
                className="flex w-full items-baseline gap-2 px-3 py-1.5 text-left hover:bg-white/10">
                <span className="code shrink-0">{t.label}</span>
                {t.sub && <span className="truncate text-white/50">{t.sub}</span>}
              </button>
            </li>
          )) : <li className="px-3 py-1.5 text-white/50">No matching record you can tag.</li>}
        </ul>
      )}
    </div>
  );
}
