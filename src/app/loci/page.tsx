import { Suspense } from "react";
import type { Metadata } from "next";
import { FilterBar, Thumb } from "@/components/filter-bar";
import { NewButton } from "@/components/record";
import { A, Badge, PageHeader, Pager, Skeleton, Table } from "@/components/ui";
import { listLoci, seasonsAndAreas } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { keep, str, type SP } from "@/lib/params";
import { href } from "@/lib/urls";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Loci" };

export default function Page({ searchParams }: PageProps<"/loci">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Loci" actions={<Suspense fallback={null}><NewButton href="/new/locus" entity="locus">New locus</NewButton></Suspense>} />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = { q: str(sp, "q"), season: str(sp, "season"), area: str(sp, "area"), page: str(sp, "page") };
  const [res, opts] = await Promise.all([listLoci(p), seasonsAndAreas()]);
  return (
    <>
      <FilterBar path="/loci" q={p.q} placeholder="Code, type, phase, period, description…" selects={[
        { name: "season", label: "Season", options: opts.seasons, value: p.season },
        { name: "area", label: "Area", options: opts.areas, value: p.area },
      ]} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={keep(sp, ["q", "season", "area"])} />
      <Table rows={res.rows} rowKey={(r) => String(r.id)} columns={[
        { label: "", cell: (r) => <Thumb id={r.thumb} />, className: "w-12" },
        { label: "Locus", cell: (r) => <A href={href.locus(Number(r.season_code), String(r.area_code), Number(r.locus_no))}>{String(r.code)}</A> },
        { label: "Square", cell: (r) => r.square as string },
        { label: "Type", cell: (r) => r.locus_type as string },
        { label: "Phase", cell: (r) => r.phase as string },
        { label: "Period", cell: (r) => r.period as string },
        { label: "Opened", cell: (r) => fmtDate(r.date_open) },
        { label: "Baskets", cell: (r) => String(r.baskets), className: "text-right tabular-nums" },
        { label: "Status", cell: (r) => (r.status ? <Badge>{String(r.status)}</Badge> : null) },
        { label: "Description", cell: (r) => <span className="line-clamp-2 max-w-md text-zinc-600 dark:text-zinc-400">{r.description as string}</span> },
      ]} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={keep(sp, ["q", "season", "area"])} />
    </>
  );
}
