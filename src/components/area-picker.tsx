"use client";

import { useTransition } from "react";
import { ChevronDown, Loader2, MapPin } from "lucide-react";
import { setHomeArea } from "@/app/(app)/overview-actions";

/** "Area A1 ▾" on the Overview: choosing an area remembers it for this person. */
export function AreaPicker({ area, areas }: { area: string; areas: string[] }) {
  const [pending, start] = useTransition();
  return (
    <label className="relative inline-flex items-center gap-1.5 rounded-full border bg-card py-1 pl-3 pr-8 text-sm font-medium shadow-xs hover:border-ring">
      {pending ? <Loader2 className="size-4 animate-spin text-primary" /> : <MapPin className="size-4 text-primary" />}
      <span>Area</span>
      <select
        aria-label="My area"
        value={area}
        disabled={pending}
        onChange={(e) => start(() => setHomeArea(e.target.value))}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {areas.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
      <span className="code">{area}</span>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-muted-foreground" />
    </label>
  );
}
