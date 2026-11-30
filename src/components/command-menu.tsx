"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Castle, CornerDownLeft, Gem, History, Layers, Leaf, Search, Shapes, TextSearch } from "lucide-react";
import { Bucket } from "@/components/icons";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { NAV } from "@/components/nav-links";
import { useRecent } from "@/components/recent";
import { cn } from "@/lib/utils";

type Hit = { group: string; label: string; sub?: string; href: string };
const ICONS: Record<string, typeof Layers> = {
  Loci: Layers, Features: Castle, Baskets: Bucket, Objects: Gem, "Pottery types": Shapes, "Object names": Gem, "Search text": TextSearch, Mentions: TextSearch,
};
const OPEN_EVENT = "azk:open-command";

/** Button that opens the palette (sidebar and top bar). */
export function SearchButton({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className={cn(
        "flex items-center gap-2 rounded-lg border bg-background text-sm text-muted-foreground transition-colors hover:border-ring hover:text-foreground",
        compact ? "size-9 justify-center pointer-coarse:size-11" : "h-9 w-full px-2.5",
        className,
      )}
      aria-label="Search records"
    >
      <Search className="size-4 shrink-0" />
      {!compact && (
        <>
          <span className="flex-1 text-left">Go to…</span>
          <kbd className="rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl K</kbd>
        </>
      )}
    </button>
  );
}

/** Ctrl+K (or /) anywhere: type a code, number or word and jump to the record. */
export function CommandMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState("");
  const seq = useRef(0);
  const recent = useRecent(undefined, 8);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest("input, textarea, select, [contenteditable]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    const term = q.trim();
    const my = ++seq.current;
    if (!term) return;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(term)}`);
        const data = (await r.json()) as { hits?: Hit[] };
        if (my === seq.current) {
          setHits(data.hits ?? []);
          // Highlight the first result so Enter opens it straight away.
          const first = data.hits?.[0];
          setSelected(first ? first.href + first.label : "");
        }
      } finally {
        if (my === seq.current) setLoading(false);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  const go = (to: string) => {
    setOpen(false);
    setQ("");
    setHits([]);
    router.push(to);
  };
  const groups = [...new Set(hits.map((h) => h.group))];
  const term = q.trim();

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Go to a record" description="Type a code, number or word">
      <Command shouldFilter={false} value={selected} onValueChange={setSelected}>
        <CommandInput value={q} onValueChange={(v) => { setQ(v); if (!v.trim()) setHits([]); }} placeholder="12/W1/L105, L105, 50083, 50083/1, BL101a, lamp…" />
        <CommandList className="max-h-[60vh]">
          {term && !loading && !hits.length && <CommandEmpty>Nothing found for “{term}”.</CommandEmpty>}
          {!term && recent.length > 0 && (
            <CommandGroup heading="Recently viewed">
              {recent.map((r) => (
                <CommandItem key={r.href} value={"recent " + r.href} onSelect={() => go(r.href)}>
                  <History /> <span className="code">{r.label}</span>
                  <CornerDownLeft className="ml-auto opacity-0 group-data-[selected=true]/command-item:opacity-60" />
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {!term && (
            <CommandGroup heading="Pages">
              {NAV.map((n) => (
                <CommandItem key={n.to} value={n.to} onSelect={() => go(n.to)}>
                  <n.icon /> {n.label}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {groups.map((g) => {
            const Icon = ICONS[g] ?? Leaf;
            return (
              <CommandGroup key={g} heading={g}>
                {hits.filter((h) => h.group === g).map((h) => (
                  <CommandItem key={h.href + h.label} value={h.href + h.label} onSelect={() => go(h.href)}>
                    <Icon />
                    <span className={g === "Search text" || g === "Object names" ? "" : "code"}>{h.label}</span>
                    {h.sub && <span className="truncate text-xs text-muted-foreground">{h.sub}</span>}
                    <CornerDownLeft className="ml-auto opacity-0 group-data-[selected=true]/command-item:opacity-60" />
                  </CommandItem>
                ))}
              </CommandGroup>
            );
          })}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
