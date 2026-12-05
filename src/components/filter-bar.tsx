import Link from "next/link";
import { Search, X } from "lucide-react";
import { AdvancedFilter } from "@/components/advanced-filter";
import { SavedFilters } from "@/components/saved-filters";
import { buttonVariants } from "@/components/ui/button";
import { describeSpec, isAdvList, parseSpec } from "@/lib/adv-filter";
import { describeFilter, type FilterKind } from "@/lib/col-filters";
import { cn } from "@/lib/utils";

type Select = { name: string; label: string; options: string[]; value?: string };

const field =
  "h-9 rounded-lg border border-input bg-background px-2.5 text-sm shadow-xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 pointer-coarse:h-11";

/** A plain GET form, so filters live in the address and can be bookmarked or shared. */
/** Yes/no filters reached from links (e.g. "Baskets with no locus"): shown as chips, kept when filtering. */
type Flag = { name: string; label: string; on: boolean };
/** A filter set from a column header (f.<key>=…). */
export type ColumnFilter = { key: string; label: string; kind: FilterKind; value: string };

/** The column filters now in the address, named as in the table: for FilterBar's `columns`. */
export function columnFilters(active: Record<string, string> | undefined, kinds: Record<string, FilterKind>, labels: Record<string, string>): ColumnFilter[] {
  return Object.entries(active ?? {}).filter(([k, v]) => v && kinds[k]).map(([key, value]) => ({ key, value, kind: kinds[key], label: labels[key] ?? key }));
}

export function FilterBar({ path, q, placeholder, selects, sort, flags = [], columns = [] }: {
  path: string; q?: string; placeholder: string; selects: Select[]; sort?: { sort?: string; dir?: string }; flags?: Flag[]; columns?: ColumnFilter[];
}) {
  const onFlags = flags.filter((f) => f.on);
  // The advanced filter window (src/components/advanced-filter.tsx), on the list pages /loci, /baskets…
  const slug = path.slice(1);
  const advList = isAdvList(slug) ? slug : null;
  const active = [...selects.filter((s) => s.value), ...onFlags.map((f) => ({ name: f.name, label: f.label, options: [], value: "1" }))];
  const colPairs = columns.map((c) => [`f.${c.key}`, c.value] as [string, string]);
  const keepSort = [...Object.entries(sort ?? {}).filter(([, v]) => v), ...onFlags.map((f) => [f.name, "1"]), ...colPairs] as [string, string][];
  return (
    <div className="space-y-2">
      {/* keyed on its values: after an in-app jump (a chip, a saved filter) the boxes show the new values, not the old ones */}
      <form key={[q ?? "", ...selects.map((s) => s.value ?? "")].join("|")} action={path} className="flex flex-wrap items-end gap-2">
        {keepSort.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <label className="relative min-w-52 flex-1">
          <span className="sr-only">Search</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input name="q" defaultValue={q} placeholder={placeholder} className={cn(field, "w-full pl-8")} />
        </label>
        {selects.map((s) => (
          <label key={s.name} className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {s.label}
            <select name={s.name} defaultValue={s.value ?? ""} className={cn(field, "min-w-24 text-foreground")}>
              <option value="">All</option>
              {s.options.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </label>
        ))}
        <button className={buttonVariants()}>Show</button>
        {advList && <AdvancedFilter list={advList} value={columns.find((c) => c.key === "adv")?.value ?? null} />}
        {advList && <SavedFilters list={advList} path={path} />}
      </form>
      {(active.length > 0 || q || columns.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {q && <Chip label={`“${q}”`} href={hrefWithout(path, q, selects, "q", keepSort)} />}
          {active.map((s) => (
            <Chip key={s.name} label={s.options.length ? `${s.label}: ${s.value}` : s.label}
              href={hrefWithout(path, q, selects, s.name, keepSort.filter(([k]) => k !== s.name))} />
          ))}
          {columns.map((c) => (
            <Chip key={c.key} label={c.key === "adv" && advList ? `Advanced: ${describeSpec(advList, parseSpec(c.value)) || "no conditions"}` : `${c.label}: ${describeFilter(c.kind, c.value)}`}
              href={hrefWithout(path, q, selects, `f.${c.key}`, keepSort.filter(([k]) => k !== `f.${c.key}`))} />
          ))}
          <Link href={path} className="ml-1 text-muted-foreground hover:text-foreground hover:underline">Clear all</Link>
        </div>
      )}
    </div>
  );
}

function hrefWithout(path: string, q: string | undefined, selects: Select[], drop: string, keepSort: [string, string][] = []) {
  const p = new URLSearchParams(keepSort);
  if (q && drop !== "q") p.set("q", q);
  for (const s of selects) if (s.value && s.name !== drop) p.set(s.name, s.value);
  return p.size ? `${path}?${p}` : path;
}

function Chip({ label, href }: { label: string; href: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 rounded-full border bg-accent px-2.5 py-1 font-medium text-accent-foreground hover:border-ring" title="Remove this filter">
      {label} <X className="size-3" />
    </Link>
  );
}

/** Fixed 40×40 square in every list: max-w-none stops a narrow table column from squeezing it. */
export function Thumb({ id }: { id: unknown }) {
  if (!id) return <div className="size-10 min-w-10 rounded-md bg-muted" />;
  // eslint-disable-next-line @next/next/no-img-element -- served by our own /media route
  return <img src={`/media/${id}/thumb`} alt="" loading="lazy" className="size-10 min-w-10 max-w-none rounded-md bg-muted object-cover ring-1 ring-border" />;
}
