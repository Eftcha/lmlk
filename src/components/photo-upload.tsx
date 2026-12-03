"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, CircleAlert, ImagePlus, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { Entity } from "@/lib/permissions";

type Kind = "photo" | "plan" | "drawing" | "other";
const KINDS: [Kind, string][] = [["photo", "Photo"], ["plan", "Plan"], ["drawing", "Drawing"], ["other", "Other"]];
const MAX_MB = 30; // as MAX_UPLOAD_MB in src/lib/photos.ts

type Item = { key: string; file: File; state: "waiting" | "sending" | "done" | "error"; progress: number; message?: string };

/** One file to /api/media/upload, with upload progress (fetch cannot report it). */
function send(form: FormData, onProgress: (p: number) => void): Promise<{ ok: boolean; how?: string; error?: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media/upload");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      try { resolve(JSON.parse(xhr.responseText)); } catch { resolve({ ok: false, error: `Upload failed (${xhr.status}).` }); }
    };
    xhr.onerror = () => resolve({ ok: false, error: "No connection. Try again when the connection is back." });
    xhr.send(form);
  });
}

const DONE_TEXT: Record<string, string> = {
  added: "Added",
  slot: "Added in place of the FileMaker photo of that name",
  linked: "Added (this file was already stored)",
  already: "Already on this record",
};

/**
 * "Add photos" on a record: take a photo with the phone or tablet camera, choose images from the device, or
 * drop files on the window (computer). Each file is sent on its own, with progress; the page updates at the end.
 */
export function AddPhotos({ entity, id, compact = false }: { entity: Entity; id: string; compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("photo");
  const [caption, setCaption] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const camera = useRef<HTMLInputElement>(null), files = useRef<HTMLInputElement>(null);
  const added = useRef(false);

  const update = (key: string, patch: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  async function upload(list: FileList | File[] | null) {
    const chosen = [...(list ?? [])];
    if (!chosen.length) return;
    const batch: Item[] = chosen.map((file, i) => ({ key: `${Date.now()}-${i}-${file.name}`, file, state: "waiting", progress: 0 }));
    setItems((xs) => [...xs, ...batch]);
    setBusy(true);
    for (const it of batch) {
      if (it.file.size > MAX_MB * 1024 * 1024) { update(it.key, { state: "error", message: `Larger than ${MAX_MB} MB.` }); continue; }
      update(it.key, { state: "sending" });
      const form = new FormData();
      form.set("entity", entity); form.set("id", id); form.set("kind", kind); form.set("caption", caption); form.set("file", it.file);
      const r = await send(form, (p) => update(it.key, { progress: p }));
      if (r.ok) { added.current = true; update(it.key, { state: "done", progress: 1, message: DONE_TEXT[r.how ?? "added"] }); }
      else update(it.key, { state: "error", message: r.error?.replace(`${it.file.name}: `, "") ?? "Upload failed." });
    }
    setBusy(false);
    if (camera.current) camera.current.value = "";
    if (files.current) files.current.value = "";
    if (added.current) router.refresh();
  }

  function onOpenChange(o: boolean) {
    if (!o && busy) return; // keep the window while files are still being sent
    setOpen(o);
    if (!o) { setItems([]); setCaption(""); added.current = false; }
  }

  const failed = items.filter((x) => x.state === "error").length, done = items.filter((x) => x.state === "done").length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" title="Add photos, plans or drawings to this record">
          <ImagePlus /> <span className={cn(compact && "sr-only sm:not-sr-only")}>Add photos</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-lg"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }}
        onDrop={(e) => { e.preventDefault(); setOver(false); void upload(e.dataTransfer.files); }}
      >
        <DialogHeader>
          <DialogTitle>Add photos</DialogTitle>
          <DialogDescription>Images go on this record for the whole team. Choose what they are first.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div role="radiogroup" aria-label="What the images are" className="flex flex-wrap gap-1.5">
            {KINDS.map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} disabled={busy} onClick={() => setKind(k)}
                className={cn("rounded-md border px-3 py-1.5 text-sm", kind === k ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                {label}
              </button>
            ))}
          </div>
          <input value={caption} onChange={(e) => setCaption(e.target.value)} disabled={busy} maxLength={500}
            placeholder="Note (optional) — e.g. section facing north"
            className="h-9 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50" />

          <div className={cn("flex flex-col items-center gap-3 rounded-lg border-2 border-dashed p-5 text-center transition-colors", over && "border-primary bg-primary/5")}>
            <div className="flex flex-wrap justify-center gap-2">
              {/* On phones and tablets: straight to the camera. */}
              <Button type="button" disabled={busy} onClick={() => camera.current?.click()} className="pointer-fine:hidden">
                <Camera /> Take photo
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => files.current?.click()}>
                <Upload /> Choose images
              </Button>
            </div>
            <p className="hidden text-xs text-muted-foreground pointer-fine:block">or drop image files here · up to {MAX_MB} MB each</p>
            <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void upload(e.target.files)} />
            <input ref={files} type="file" accept="image/*,.tif,.tiff" multiple hidden onChange={(e) => void upload(e.target.files)} />
          </div>

          {items.length > 0 && (
            <ul className="max-h-56 space-y-1.5 overflow-y-auto text-sm" aria-live="polite">
              {items.map((it) => (
                <li key={it.key} className="flex items-start gap-2">
                  {it.state === "done" ? <Check className="mt-0.5 size-4 shrink-0 text-green-600" />
                    : it.state === "error" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-600" />
                    : <Loader2 className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground", it.state === "sending" && "animate-spin")} />}
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{it.file.name}</div>
                    {it.state === "sending" && (
                      <div className="mt-1 h-1.5 overflow-hidden rounded bg-muted"><div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(it.progress * 100)}%` }} /></div>
                    )}
                    {it.message && <div className={cn("text-xs", it.state === "error" ? "text-red-600" : "text-muted-foreground")}>{it.message}</div>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter className="items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            {busy ? "Sending…" : items.length ? `${done} added${failed ? `, ${failed} failed` : ""}` : ""}
          </span>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{items.length ? "Done" : "Cancel"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
