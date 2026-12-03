import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { badgeVariants } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton as UiSkeleton } from "@/components/ui/skeleton";
import { EditableField, EmptyFields } from "@/components/record-edit";
import { Gallery } from "@/components/gallery";
import { PreviewLink } from "@/components/preview";
import { ServerColumnMenu } from "@/components/column-menu";
import { ClientSortTable } from "@/components/sort-table";
import type { FilterKind } from "@/lib/col-filters";
import type { FieldDef } from "@/lib/entities";
import { inputValue } from "@/lib/field-values";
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
          <PreviewLink key={i} href={s.href} className="font-medium text-link underline decoration-link/30 underline-offset-2 hover:decoration-link" title={s.note}>
            {s.text}
            {s.note && <sup className="ml-0.5 text-[10px] text-muted-foreground">{s.note.replace("season ", "")}</sup>}
          </PreviewLink>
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

/**
 * Grid of label/value pairs. Empty values are hidden; with `editable`, filled values can be
 * clicked to edit in place and empty ones are offered as small "+ Field" buttons.
 */
export function FieldGrid({ fields, row, links = {}, editable = false }: {
  fields: FieldDef[]; row: Record<string, unknown>; links?: Record<string, Segment[]>; editable?: boolean;
}) {
  const filled = fields.filter((fd) => formatValue(fd, row[fd.col]) !== "");
  const empty = editable ? fields.filter((fd) => !fd.readOnly && !fd.retired && formatValue(fd, row[fd.col]) === "") : [];
  if (!filled.length && !empty.length) return <Empty>Nothing recorded.</Empty>;
  return (
    <div className="space-y-4">
      {filled.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {filled.map((fd) => {
            const display = fd.type === "status" ? <StatusBadge status={row[fd.col]} label /> : links[fd.col] ? <RefText segments={links[fd.col]} /> : formatValue(fd, row[fd.col]);
            return (
              <div key={fd.col} className={fd.wide || fd.type === "textarea" ? "sm:col-span-2 lg:col-span-3" : ""}>
                <dt className="text-xs font-medium text-muted-foreground">{fd.label}</dt>
                <dd className={cn("mt-1 whitespace-pre-line text-sm leading-relaxed", (fd.type === "decimal" || fd.type === "int") && "tabular-nums")}>
                  {editable && !fd.readOnly ? <EditableField fd={fd} raw={inputValue(fd, row[fd.col])}>{display}</EditableField> : display}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {empty.length > 0 && <EmptyFields fields={empty} />}
    </div>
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
/**
 * A table column. `sortKey` = sorted on the server (paged lists; the key must be in the list's
 * sort spec in lib/data.ts). `sortValue` = sorted in the browser (small tables on record pages).
 */
export type Column<T> = {
  label: string; cell: (row: T) => ReactNode; className?: string;
  sortKey?: string; sortValue?: (row: T) => string | number | null | undefined;
  /** The column's key for header filters when it differs from sortKey (or the column cannot be sorted). */
  filterKey?: string;
};
export type ServerSort = { key?: string; dir?: string; href: (key: string, dir: "asc" | "desc") => string };
/** Header filters of a list page: which columns can be filtered and how, and the filters now in the address. */
export type ServerFilters = { list: string; kinds: Record<string, FilterKind>; active: Record<string, string> };

/** "Period" for f.period: the chips under the filter bar use the table's own column names. */
export function columnLabels<T>(columns: Column<T>[]): Record<string, string> {
  return Object.fromEntries(columns.filter((c) => c.filterKey ?? c.sortKey).map((c) => [c.filterKey ?? c.sortKey!, c.label]));
}

const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
/** Helpers for sortValue: numbers (levels, counts) and dates sort numerically; text naturally (L9 < L10). */
export const sortNum = (v: unknown) => { const n = num(v); return n === null || Number.isNaN(n) ? null : n; };
export const sortText = (v: unknown) => (v === null || v === undefined ? null : String(v));

export function Table<T>({ rows, columns, rowKey, empty = "No records.", sort, filters }: {
  rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; empty?: string; sort?: ServerSort; filters?: ServerFilters;
}) {
  // A list page keeps its headers when nothing matches, so a column filter can be changed from there.
  if (!rows.length && !sort && !filters) return <Empty>{empty}</Empty>;
  if (!sort && columns.some((c) => c.sortValue)) {
    return (
      <ClientSortTable
        columns={columns.map((c) => ({ label: c.label, className: c.className, sortable: !!c.sortValue }))}
        rows={rows.map((r) => ({
          key: rowKey(r),
          cells: columns.map((c, i) => <Fragment key={i}>{c.cell(r)}</Fragment>),
          values: columns.map((c) => (c.sortValue ? (c.sortValue(r) ?? null) : null)),
        }))}
      />
    );
  }
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0 sm:rounded-lg sm:border">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead className="sticky top-0 z-[1] bg-muted/60 backdrop-blur">
          <tr className="border-b text-left text-xs text-muted-foreground">
            {columns.map((c) => {
              const active = sort && c.sortKey && sort.key === c.sortKey;
              const dir = active ? (sort.dir === "desc" ? "desc" : "asc") : null;
              const key = c.filterKey ?? c.sortKey;
              const kind = key ? filters?.kinds[key] : undefined;
              return (
                <th key={c.label} className={cn("px-3 py-2.5 font-medium first:pl-4", c.className)} aria-sort={dir ? (dir === "asc" ? "ascending" : "descending") : undefined}>
                  {key && ((sort && c.sortKey) || kind) ? (
                    <ServerColumnMenu label={c.label} list={filters?.list ?? ""} col={key} sortKey={sort ? c.sortKey : undefined} sortState={dir}
                      kind={kind} value={kind ? (filters?.active[key] ?? null) : null} />
                  ) : c.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {!rows.length && (
            <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-muted-foreground">{empty}</td></tr>
          )}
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

/** Link to a record; record codes are set in the monospace face. `preview` opens the side-panel card. */
export function A({ href, children, code = true, preview = false }: { href: string | null | undefined; children: ReactNode; code?: boolean; preview?: boolean }) {
  if (!href) return <span className={code ? "code" : undefined}>{children}</span>;
  if (preview) return <PreviewLink href={href} className={cn("font-medium text-link hover:underline", code && "code")}>{children}</PreviewLink>;
  return (
    <Link href={href} className={cn("font-medium text-link hover:underline", code && "code")}>
      {children}
    </Link>
  );
}

// ------------------------------------------------------------------ photos
export type PhotoItem = { id: string; file_status: string; kind: string; original_name: string | null; photo_ref: string | null; caption?: string | null; width_px: number | null; height_px: number | null };

export function PhotoGrid({ photos }: { photos: PhotoItem[] }) {
  return <Gallery photos={photos} />;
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
