import Link from "next/link";
import { btn, btnPrimary } from "@/components/ui";

type Select = { name: string; label: string; options: string[]; value?: string };

/** A plain GET form, so filters live in the address and can be bookmarked or shared. */
export function FilterBar({ path, q, placeholder, selects }: { path: string; q?: string; placeholder: string; selects: Select[] }) {
  const input = "rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950";
  return (
    <form action={path} className="flex flex-wrap items-end gap-2">
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-zinc-500">
        Search
        <input name="q" defaultValue={q} placeholder={placeholder} className={input} />
      </label>
      {selects.map((s) => (
        <label key={s.name} className="flex flex-col gap-1 text-xs text-zinc-500">
          {s.label}
          <select name={s.name} defaultValue={s.value ?? ""} className={input}>
            <option value="">All</option>
            {s.options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
      ))}
      <button className={btnPrimary}>Show</button>
      <Link href={path} className={btn}>Clear</Link>
    </form>
  );
}

export function Thumb({ id }: { id: unknown }) {
  if (!id) return <div className="h-10 w-10 rounded bg-zinc-100 dark:bg-zinc-900" />;
  // eslint-disable-next-line @next/next/no-img-element -- served by our own /media route
  return <img src={`/media/${id}/thumb`} alt="" loading="lazy" className="h-10 w-10 rounded bg-zinc-100 object-cover dark:bg-zinc-900" />;
}
