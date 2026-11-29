"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { ColumnMenu, type Value } from "@/components/column-menu";
import { EMPTY_VALUE, passes, type FilterKind } from "@/lib/col-filters";
import { cn } from "@/lib/utils";

export type ClientCol = { label: string; className?: string; sortable: boolean };
export type ClientRow = { key: string; cells: ReactNode[]; values: (string | number | null)[] };

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** How to filter a column, from its values: numbers by range, few distinct texts by ticking, otherwise "contains". */
function kindOf(values: (string | number | null)[]): FilterKind {
  const present = values.filter((v) => v !== null && v !== "");
  if (present.length && present.every((v) => typeof v === "number")) return "range";
  if (present.length && present.every((v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v))) return "list";
  return new Set(present.map(String)).size <= 40 ? "list" : "text";
}

/**
 * Small tables on record pages (a locus's baskets, a basket's objects…): every column header sorts and
 * filters in the browser, with the same menu as the list pages.
 */
export function ClientSortTable({ columns, rows }: { columns: ClientCol[]; rows: ClientRow[] }) {
  const [sort, setSort] = useState<{ i: number; dir: 1 | -1 } | null>(null);
  const [filters, setFilters] = useState<Record<number, string>>({});
  const kinds = useMemo(() => columns.map((c, i) => (c.sortable ? kindOf(rows.map((r) => r.values[i])) : null)), [columns, rows]);

  const filtered = useMemo(() => {
    const active = Object.entries(filters).filter(([, v]) => v);
    if (!active.length) return rows;
    return rows.filter((r) => active.every(([i, raw]) => passes(kinds[+i] ?? "text", raw, r.values[+i])));
  }, [rows, filters, kinds]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const { i, dir } = sort;
    return [...filtered].sort((a, b) => {
      const x = a.values[i], y = b.values[i];
      const ex = x === null || x === "", ey = y === null || y === "";
      if (ex || ey) return ex === ey ? 0 : ex ? 1 : -1;
      return dir * (typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y)));
    });
  }, [filtered, sort]);

  // The checklist: values of this column among the rows that pass the other columns' filters.
  const valuesFor = useCallback((i: number) => async (): Promise<Value[]> => {
    const others = Object.entries(filters).filter(([k, v]) => v && +k !== i);
    const counts = new Map<string, number>();
    for (const r of rows) {
      if (!others.every(([k, raw]) => passes(kinds[+k] ?? "text", raw, r.values[+k]))) continue;
      const v = r.values[i];
      const key = v === null || v === "" ? EMPTY_VALUE : String(v);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts].map(([v, n]) => ({ v: v === EMPTY_VALUE ? null : v, n }));
  }, [rows, filters, kinds]);

  const activeCount = Object.values(filters).filter(Boolean).length;
  return (
    <div className="space-y-2">
      {activeCount > 0 && (
        <p className="text-xs text-muted-foreground">
          Showing {sorted.length} of {rows.length} ·{" "}
          <button type="button" className="text-primary hover:underline" onClick={() => setFilters({})}>Clear {activeCount > 1 ? "filters" : "filter"}</button>
        </p>
      )}
      <div className="-mx-4 overflow-x-auto sm:mx-0 sm:rounded-lg sm:border">
        <table className="w-full min-w-max border-collapse text-sm">
          <thead className="sticky top-0 z-[1] bg-muted/60 backdrop-blur">
            <tr className="border-b text-left text-xs text-muted-foreground">
              {columns.map((c, i) => (
                <th key={c.label + i} className={cn("px-3 py-2.5 font-medium first:pl-4", c.className)} aria-sort={sort?.i === i ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                  {c.sortable && c.label ? (
                    <ColumnMenu
                      label={c.label}
                      sort={{ state: sort?.i === i ? (sort.dir === 1 ? "asc" : "desc") : null, onSort: (d) => setSort({ i, dir: d === "asc" ? 1 : -1 }) }}
                      filter={{
                        kind: kinds[i] ?? "text",
                        value: filters[i] || null,
                        loadValues: valuesFor(i),
                        onApply: (v) => setFilters((f) => ({ ...f, [i]: v ?? "" })),
                      }}
                    />
                  ) : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!sorted.length && (
              <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-sm text-muted-foreground">No rows match the filter.</td></tr>
            )}
            {sorted.map((r) => (
              <tr key={r.key} className="border-b align-top transition-colors last:border-0 hover:bg-accent/40">
                {r.cells.map((cell, i) => (
                  <td key={i} className={cn("px-3 py-2.5 first:pl-4 pointer-coarse:py-3.5", columns[i].className)}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
