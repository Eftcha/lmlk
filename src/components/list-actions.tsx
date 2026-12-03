"use client";

import { useSearchParams } from "next/navigation";
import { FileSpreadsheet, Printer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { ListName } from "@/lib/data";

const btn = cn(buttonVariants({ variant: "outline" }), "shadow-xs");

/**
 * List page buttons: the list as it is filtered and sorted now, as an Excel file, or as printed record cards.
 * Both take the list page's own address settings (search, season, area, column filters, sort).
 */
export function ListActions({ list, cards = true }: { list: ListName; cards?: boolean }) {
  const sp = new URLSearchParams(useSearchParams());
  sp.delete("page");
  sp.delete("text");
  const qs = sp.size ? `?${sp}` : "";
  return (
    <>
      <a href={`/api/export/${list}${qs}`} className={btn} download title="Download this list, as filtered now, as an Excel file">
        <FileSpreadsheet className="size-4" /> Excel
      </a>
      {cards && (
        <a href={`/print/list/${list}${qs}`} target="_blank" rel="noopener" className={btn} title="Print the record cards of this list, as filtered now">
          <Printer className="size-4" /> Print cards
        </a>
      )}
    </>
  );
}
