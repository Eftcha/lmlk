import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { badgeVariants } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton as UiSkeleton } from "@/components/ui/skeleton";
import type { FieldDef } from "@/lib/entities";
import { fmtBool, fmtDate, fmtNum, fmtStatus, STATUS_LABEL } from "@/lib/format";
import type { Segment } from "@/lib/refs";

// App-level building blocks on top of shadcn/ui. Pages import from here.

// ------------------------------------------------------------------ layout pieces
export function PageHeader({ kicker, title, children, actions }: { kicker?: ReactNode; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {kicker && <div className="text-sm text-muted-foreground">{kicker}</div>}
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{title}</h1>
        {children && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">{children}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, children, aside, id }: { title: string; children: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-xl border bg-card p-4 text-card-foreground shadow-xs sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>
        {aside && <div className="text-sm text-muted-foreground">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

type Tone = "zinc" | "amber" | "green" | "red" | "blue" | "primary";
const TONES: Record<Tone, string> = {
  zinc: "bg-secondary text-secondary-foreground",
  primary: "bg-accent text-accent-foreground",
  amber: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  green: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200",
  red: "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200",
  blue: "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200",
};

export function Badge({ children, tone = "zinc", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <span className={cn(badgeVariants({ variant: "secondary" }), TONES[tone], "rounded-md", className)}>{children}</span>;
}

/** Basket and locus status: + keep (green), -- don't keep (grey), R restoration (amber), W goes with other baskets (blue). */
export function StatusBadge({ status, label = false }: { status: unknown; label?: boolean }) {
  if (!status) return null;
  const s = String(status);
  const tone: Tone = s === "+" ? "green" : s === "R" ? "amber" : s === "W" ? "blue" : s === "--" ? "zinc" : "red";
  return (
    <Badge tone={tone} className="font-mono">
      {s}
      {label && STATUS_LABEL[s] ? <span className="font-sans font-normal"> {STATUS_LABEL[s]}</span> : null}
    </Badge>
  );
}

export const btn = cn(buttonVariants({ variant: "outline" }), "shadow-xs");
export const btnPrimary = buttonVariants({ variant: "default" });

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

// ------------------------------------------------------------------ values
export function RefText({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) =>
        !("href" in s) ? (
          <span key={i}>{s.text}</span>
        ) : s.href ? (
          <Link key={i} href={s.href} className="font-medium text-link underline decoration-link/30 underline-offset-2 hover:decoration-link" title={s.note}>
            {s.text}
            {s.note && <sup className="ml-0.5 text-[10px] text-muted-foreground">{s.note.replace("season ", "")}</sup>}
          </Link>
        ) : (
          <span key={i} className="underline decoration-muted-foreground/60 decoration-dotted underline-offset-2" title={s.note}>
            {s.text}
          </span>
        ),
      )}
    </>
  );
}

export function formatValue(fd: FieldDef, v: unknown): string {
  switch (fd.type) {
    case "date": return fmtDate(v);
    case "decimal": return fmtNum(v);
    case "bool": return fmtBool(v);
    case "status": return fmtStatus(v);
    default: return v == null ? "" : String(v);
  }
}

/** Grid of label/value pairs; empty values are hidden unless showEmpty. */
export function FieldGrid({ fields, row, links = {}, showEmpty = false }: {
  fields: FieldDef[]; row: Record<string, unknown>; links?: Record<string, Segment[]>; showEmpty?: boolean;
}) {
  const shown = fields.filter((fd) => showEmpty || formatValue(fd, row[fd.col]) !== "");
  if (!shown.length) return <Empty>Nothing recorded.</Empty>;
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((fd) => (
        <div key={fd.col} className={fd.wide || fd.type === "textarea" ? "sm:col-span-2 lg:col-span-3" : ""}>
          <dt className="text-xs font-medium text-muted-foreground">{fd.label}</dt>
          <dd className={cn("mt-1 whitespace-pre-line text-sm leading-relaxed", (fd.type === "decimal" || fd.type === "int") && "tabular-nums")}>
            {fd.type === "status" ? <StatusBadge status={row[fd.col]} label /> : links[fd.col] ? <RefText segments={links[fd.col]} /> : formatValue(fd, row[fd.col]) || <span className="text-muted-foreground">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function KV({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs font-medium text-muted-foreground">{k}</dt>
          <dd className="mt-1 text-sm tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// ------------------------------------------------------------------ tables
export type Column<T> = { label: string; cell: (row: T) => ReactNode; className?: string };

export function Table<T>({ rows, columns, rowKey, empty = "No records." }: {
  rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; empty?: string;
}) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0 sm:rounded-lg sm:border">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead className="sticky top-0 z-[1] bg-muted/60 backdrop-blur">
          <tr className="border-b text-left text-xs text-muted-foreground">
            {columns.map((c) => (
              <th key={c.label} className={cn("px-3 py-2.5 font-medium first:pl-4", c.className)}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} className="border-b align-top transition-colors last:border-0 hover:bg-accent/40">
              {columns.map((c) => (
                <td key={c.label} className={cn("px-3 py-2.5 first:pl-4 pointer-coarse:py-3.5", c.className)}>{c.cell(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Link to a record; record codes are set in the monospace face. */
export function A({ href, children, code = true }: { href: string | null | undefined; children: ReactNode; code?: boolean }) {
  if (!href) return <span className={code ? "code" : undefined}>{children}</span>;
  return (
    <Link href={href} className={cn("font-medium text-link hover:underline", code && "code")}>
      {children}
    </Link>
  );
}

// ------------------------------------------------------------------ photos
export type PhotoItem = { id: string; file_status: string; kind: string; original_name: string | null; photo_ref: string | null; width_px: number | null; height_px: number | null };

export function PhotoGrid({ photos }: { photos: PhotoItem[] }) {
  if (!photos.length) return <Empty>No images.</Empty>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {photos.map((p) =>
        p.file_status === "attached" ? (
          <li key={p.id} className="group overflow-hidden rounded-lg border bg-muted/40">
            <a href={`/media/${p.id}/web`} target="_blank" rel="noreferrer" title="Open large" className="relative block">
              {/* eslint-disable-next-line @next/next/no-img-element -- served by our own /media route */}
              <img src={`/media/${p.id}/thumb`} alt={p.original_name ?? ""} loading="lazy" className="aspect-square w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]" />
              <Maximize2 className="absolute right-2 top-2 size-4 rounded bg-background/80 p-0.5 opacity-0 transition-opacity group-hover:opacity-100" />
              {p.kind !== "photo" && <Badge tone="primary" className="absolute left-2 top-2 capitalize">{p.kind}</Badge>}
            </a>
            <div className="flex items-center justify-between gap-2 border-t bg-card px-2 py-1.5 text-xs">
              <span className="truncate" title={p.original_name ?? ""}>{p.original_name}</span>
              <a className="shrink-0 text-muted-foreground hover:text-foreground hover:underline" href={`/media/${p.id}/orig`} target="_blank" rel="noreferrer">original</a>
            </div>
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
  );
}

// ------------------------------------------------------------------ list pages
export function Pager({ page, pages, total, params }: { page: number; pages: number; total: number; params: Record<string, string> }) {
  const link = (p: number) => "?" + new URLSearchParams({ ...params, page: String(p) }).toString();
  const nav = buttonVariants({ variant: "outline", size: "icon" });
  return (
    <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
      <span className="tabular-nums">{total.toLocaleString("en")} records</span>
      <div className="flex items-center gap-2">
        {page > 1 ? <Link aria-label="Previous page" className={nav} href={link(page - 1)}><ChevronLeft /></Link>
          : <span className={cn(nav, "pointer-events-none opacity-40")}><ChevronLeft /></span>}
        <span className="tabular-nums">Page {page} of {Math.max(pages, 1)}</span>
        {page < pages ? <Link aria-label="Next page" className={nav} href={link(page + 1)}><ChevronRight /></Link>
          : <span className={cn(nav, "pointer-events-none opacity-40")}><ChevronRight /></span>}
      </div>
    </div>
  );
}

export function Skeleton() {
  return (
    <div className="space-y-4">
      <UiSkeleton className="h-8 w-72" />
      <UiSkeleton className="h-32 w-full" />
      <UiSkeleton className="h-56 w-full" />
    </div>
  );
}
