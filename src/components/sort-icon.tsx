import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

/** Header arrow: faint double arrow when not sorted by this column, up/down when it is. */
export function SortIcon({ state }: { state: "asc" | "desc" | null }) {
  if (state === "asc") return <ArrowUp className="size-3.5 text-primary" />;
  if (state === "desc") return <ArrowDown className="size-3.5 text-primary" />;
  return <ChevronsUpDown className="size-3.5 opacity-40 transition-opacity group-hover:opacity-80" />;
}
