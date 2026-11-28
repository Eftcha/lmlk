"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowUpRight, Loader2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { STATUS_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Preview } from "@/lib/preview";

// Side-panel previews: tapping a reference (L100, B50252, 24/F567…) shows that record's card
// over the current page. Cards stack: links inside a card open the next one, Back returns.
// Ctrl/⌘-click or middle-click still opens the full page.

type Ctx = { open: (href: string) => void };
const PreviewCtx = createContext<Ctx | null>(null);

type Entry = { href: string; data?: Preview; error?: string };

export function PreviewProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Entry[]>([]);
  const reset = useCallback(() => setStack([]), []);

  const load = useCallback(async (href: string) => {
    try {
      const r = await fetch(`/api/preview?path=${encodeURIComponent(href)}`);
      const j = await r.json();
      setStack((s) => s.map((e) => (e.href === href && !e.data ? (r.ok ? { href, data: j } : { href, error: j.error ?? "Not found" }) : e)));
    } catch {
      setStack((s) => s.map((e) => (e.href === href && !e.data ? { href, error: "Could not load" } : e)));
    }
  }, []);
  const open = useCallback((href: string) => {
    setStack((s) => [...s, { href }]);
    load(href);
  }, [load]);

  const top = stack[stack.length - 1];
  return (
    <PreviewCtx.Provider value={{ open }}>
      {children}
      <Suspense fallback={null}><CloseOnNavigate onNavigate={reset} /></Suspense>
      <Sheet open={stack.length > 0} onOpenChange={(o) => !o && setStack([])}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
          {top && <Card entry={top} depth={stack.length} onBack={() => setStack((s) => s.slice(0, -1))} />}
        </SheetContent>
      </Sheet>
    </PreviewCtx.Provider>
  );
}

/** Closes the panel after going to a full page (the address is read inside Suspense). */
function CloseOnNavigate({ onNavigate }: { onNavigate: () => void }) {
  const path = usePathname();
  useEffect(() => onNavigate(), [path, onNavigate]);
  return null;
}

function Card({ entry, depth, onBack }: { entry: Entry; depth: number; onBack: () => void }) {
  const p = entry.data;
  return (
    <>
      <SheetHeader className="border-b p-4 pr-12">
        {depth > 1 && (
          <button onClick={onBack} className="mb-1 inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Back
          </button>
        )}
        <SheetDescription>{p?.kind ?? "Loading…"}</SheetDescription>
        <SheetTitle className="code text-xl">{p?.title ?? entry.href}</SheetTitle>
        {p && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {p.badges.map((b) => <span key={b} className="rounded-md bg-accent px-1.5 py-0.5 text-xs font-medium text-accent-foreground">{b}</span>)}
            {p.status && <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-xs">{p.status} <span className="font-sans">{STATUS_LABEL[p.status] ?? ""}</span></span>}
          </div>
        )}
      </SheetHeader>
      <div className="space-y-4 p-4">
        {!p && !entry.error && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading</div>}
        {entry.error && <p className="text-sm text-destructive">{entry.error}</p>}
        {p && (
          <>
            {p.thumbs.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5">
                {p.thumbs.map((t) => (
                  // eslint-disable-next-line @next/next/no-img-element -- served by our own /media route
                  <img key={t} src={`/media/${t}/thumb`} alt="" className="aspect-square w-full rounded-md bg-muted object-cover ring-1 ring-border" />
                ))}
              </div>
            )}
            {p.facts.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                {p.facts.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {p.text && <p className="whitespace-pre-line text-sm leading-relaxed">{p.text}</p>}
            {p.links.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {p.links.map((l) => (
                  <PreviewLink key={l.href} href={l.href} className="rounded-full border px-2.5 py-1 text-xs font-medium hover:border-ring">{l.label}</PreviewLink>
                ))}
              </div>
            )}
            <Link href={p.href} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/85 pointer-coarse:h-11">
              Open {p.kind.toLowerCase()} <ArrowUpRight className="size-4" />
            </Link>
          </>
        )}
      </div>
    </>
  );
}

/** A link to a record that opens its card in the side panel (Ctrl/⌘-click opens the page). */
export function PreviewLink({ href, children, className, title }: { href: string; children: ReactNode; className?: string; title?: string }) {
  const ctx = useContext(PreviewCtx);
  return (
    <Link
      href={href}
      title={title}
      className={cn(className)}
      onClick={(e) => {
        if (!ctx || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        ctx.open(href);
      }}
    >
      {children}
    </Link>
  );
}
