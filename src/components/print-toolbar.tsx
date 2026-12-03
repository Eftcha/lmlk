"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Fixed light colours: the print pages are black on white whatever the screen theme.
const btn = "inline-flex h-8 items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-900 shadow-xs hover:bg-neutral-100";

/** Above the printed cards, on screen only: print, images on / off, back. */
export function PrintToolbar({ note }: { note?: string }) {
  const path = usePathname();
  const sp = new URLSearchParams(useSearchParams());
  const images = sp.get("img") !== "0";
  if (images) sp.set("img", "0"); else sp.delete("img");
  return (
    <div className="sticky top-0 z-10 mb-6 flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-white/95 px-4 py-2 backdrop-blur print:hidden">
      <button type="button" onClick={() => window.print()} className={cn(buttonVariants({ size: "sm" }))}>
        <Printer className="size-4" /> Print
      </button>
      <a href={`${path}${sp.size ? `?${sp}` : ""}`} className={btn}>{images ? "Hide images" : "Show images"}</a>
      <button type="button" onClick={() => (history.length > 1 ? history.back() : window.close())} className={btn}>Back</button>
      {note && <span className="ml-2 text-sm text-neutral-600">{note}</span>}
    </div>
  );
}
