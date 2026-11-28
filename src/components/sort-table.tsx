"use client";

import { useMemo, useState, type ReactNode } from "react";
import { SortIcon } from "@/components/sort-icon";
import { cn } from "@/lib/utils";

export type ClientCol = { label: string; className?: string; sortable: boolean };
export type ClientRow = { key: string; cells: ReactNode[]; values: (string | number | null)[] };

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** Small tables on record pages: click a header to sort in the browser (empty values last). */
export function ClientSortTable({ columns, rows }: { columns: ClientCol[]; rows: ClientRow[] }) {
  const [sort, setSort] = useState<{ i: number; dir: 1 | -1 } | null>(null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const { i, dir } = sort;
    return [...rows].sort((a, b) => {
      const x = a.values[i], y = b.values[i];
      const ex = x === null || x === "", ey = y === null || y === "";
      if (ex || ey) return ex === ey ? 0 : ex ? 1 : -1;
      return dir * (typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y)));
    });
  }, [rows, sort]);
  const click = (i: number) => setSort((s) => (s?.i === i ? { i, dir: s.dir === 1 ? -1 : 1 } : { i, dir: 1 }));

  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0 sm:rounded-lg sm:border">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead className="sticky top-0 z-[1] bg-muted/60 backdrop-blur">
          <tr className="border-b text-left text-xs text-muted-foreground">
            {columns.map((c, i) => (
              <th key={c.label + i} className={cn("px-3 py-2.5 font-medium first:pl-4", c.className)} aria-sort={sort?.i === i ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                {c.sortable ? (
                  <button type="button" onClick={() => click(i)} className="group inline-flex items-center gap-1 hover:text-foreground">
                    {c.label}
                    <SortIcon state={sort?.i === i ? (sort.dir === 1 ? "asc" : "desc") : null} />
                  </button>
                ) : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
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
  );
}
