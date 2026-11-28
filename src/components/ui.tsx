import Link from "next/link";
import type { ReactNode } from "react";
import type { FieldDef } from "@/lib/entities";
import { fmtBool, fmtDate, fmtNum, fmtStatus } from "@/lib/format";
import type { Segment } from "@/lib/refs";

// ------------------------------------------------------------------ layout pieces
export function PageHeader({ kicker, title, children, actions }: { kicker?: ReactNode; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {kicker && <div className="text-sm text-zinc-500">{kicker}</div>}
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{title}</h1>
        {children && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">{children}</div>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{title}</h2>
        {aside && <div className="text-sm text-zinc-500">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function Badge({ children, tone = "zinc" }: { children: ReactNode; tone?: "zinc" | "amber" | "green" | "red" | "blue" }) {
  const tones = {
    zinc: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
    amber: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
    green: "bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-200",
    red: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200",
    blue: "bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-200",
  };
  return <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export const btn =
  "inline-flex items-center rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";
export const btnPrimary =
  "inline-flex items-center rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300";

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-zinc-500">{children}</p>;
}

// ------------------------------------------------------------------ values
export function RefText({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) =>
        !("href" in s) ? (
          <span key={i}>{s.text}</span>
        ) : s.href ? (
          <Link key={i} href={s.href} className="text-blue-700 underline decoration-blue-300 underline-offset-2 hover:decoration-blue-700 dark:text-blue-400" title={s.note}>
            {s.text}
            {s.note && <sup className="ml-0.5 text-[10px] text-zinc-500">{s.note.replace("season ", "")}</sup>}
          </Link>
        ) : (
          <span key={i} className="underline decoration-dotted decoration-zinc-400 underline-offset-2" title={s.note}>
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
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((fd) => (
        <div key={fd.col} className={fd.wide || fd.type === "textarea" ? "sm:col-span-2 lg:col-span-3" : ""}>
          <dt className="text-xs text-zinc-500">{fd.label}</dt>
          <dd className="mt-0.5 whitespace-pre-line text-sm">
            {links[fd.col] ? <RefText segments={links[fd.col]} /> : formatValue(fd, row[fd.col]) || <span className="text-zinc-400">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function KV({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-zinc-500">{k}</dt>
          <dd className="mt-0.5 text-sm">{v}</dd>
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
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead>
          <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500 dark:border-zinc-800">
            {columns.map((c) => (
              <th key={c.label} className={`px-3 py-2 font-medium first:pl-4 sm:first:pl-0 ${c.className ?? ""}`}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} className="border-b border-zinc-100 align-top last:border-0 hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900/50">
              {columns.map((c) => (
                <td key={c.label} className={`px-3 py-2 first:pl-4 sm:first:pl-0 ${c.className ?? ""}`}>{c.cell(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function A({ href, children }: { href: string | null | undefined; children: ReactNode }) {
  if (!href) return <>{children}</>;
  return (
    <Link href={href} className="font-medium text-blue-700 hover:underline dark:text-blue-400">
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
          <li key={p.id} className="overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800">
            <a href={`/media/${p.id}/web`} target="_blank" rel="noreferrer" title="Open large">
              {/* eslint-disable-next-line @next/next/no-img-element -- served by our own /media route */}
              <img src={`/media/${p.id}/thumb`} alt={p.original_name ?? ""} loading="lazy" className="aspect-square w-full bg-zinc-100 object-contain dark:bg-zinc-900" />
            </a>
            <div className="p-1.5 text-xs">
              <div className="truncate" title={p.original_name ?? ""}>{p.original_name}</div>
              <div className="flex justify-between text-zinc-500">
                <span>{p.kind}</span>
                <a className="underline" href={`/media/${p.id}/orig`} target="_blank" rel="noreferrer">original</a>
              </div>
            </div>
          </li>
        ) : (
          <li key={p.id} className="flex aspect-square flex-col items-center justify-center rounded-md border border-dashed border-zinc-300 p-2 text-center text-xs text-zinc-500 dark:border-zinc-700" title="Photo name from FileMaker; the file is not attached yet">
            <span>Photo not attached</span>
            <span className="mt-1 break-all font-mono">{p.photo_ref}</span>
          </li>
        ),
      )}
    </ul>
  );
}

// ------------------------------------------------------------------ list pages
export function Pager({ page, pages, total, params }: { page: number; pages: number; total: number; params: Record<string, string> }) {
  const link = (p: number) => "?" + new URLSearchParams({ ...params, page: String(p) }).toString();
  return (
    <div className="flex items-center justify-between gap-2 text-sm text-zinc-500">
      <span>{total.toLocaleString("en")} records</span>
      <div className="flex items-center gap-2">
        {page > 1 ? <Link className={btn} href={link(page - 1)}>Previous</Link> : <span className={`${btn} opacity-40`}>Previous</span>}
        <span>Page {page} of {Math.max(pages, 1)}</span>
        {page < pages ? <Link className={btn} href={link(page + 1)}>Next</Link> : <span className={`${btn} opacity-40`}>Next</span>}
      </div>
    </div>
  );
}

export function Skeleton() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-7 w-64 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-40 rounded bg-zinc-100 dark:bg-zinc-900" />
    </div>
  );
}
