import { Suspense } from "react";
import type { Metadata } from "next";
import { FilterBar } from "@/components/filter-bar";
import { A, PageHeader, Pager, Skeleton, Table } from "@/components/app-ui";
import { listBotany, seasonsAndAreas } from "@/lib/data";
import { fmtBool } from "@/lib/format";
import { keep, sortHref, str, type SP } from "@/lib/params";
import { href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Archaeobotany" };

export default function Page({ searchParams }: PageProps<"/botany">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Archaeobotany samples" />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = { q: str(sp, "q"), sort: str(sp, "sort"), dir: str(sp, "dir"), season: str(sp, "season"), area: str(sp, "area"), page: str(sp, "page") };
  const [res, opts] = await Promise.all([listBotany(p), seasonsAndAreas()]);
  return (
    <>
      <FilterBar sort={{ sort: p.sort, dir: p.dir }} path="/botany" q={p.q} placeholder="Basket, locus, type, species…" selects={[
        { name: "season", label: "Season", options: opts.seasons, value: p.season },
        { name: "area", label: "Area", options: opts.areas, value: p.area },
      ]} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={keep(sp, ["q", "season", "area", "sort", "dir"])} />
      <Table rows={res.rows} rowKey={(r) => String(r.id)} sort={{ key: p.sort, dir: p.dir, href: sortHref(sp, ["q", "season", "area"]) }} columns={[
        { label: "Sample", sortKey: "sample", cell: (r) => <A href={href.botany(String(r.id))}>Basket {String(r.basket_no)}</A> },
        { label: "Locus", sortKey: "locus", cell: (r) => <A href={hrefForCode(r.locus as string)}>{r.locus as string}</A> },
        { label: "Type", sortKey: "type", cell: (r) => r.sample_type as string },
        { label: "Phase (now)", sortKey: "phase", cell: (r) => r.phase as string },
        { label: "Period (now)", sortKey: "period", cell: (r) => r.period as string },
        { label: "C14", sortKey: "c14", cell: (r) => fmtBool(r.c14_relevant) },
        { label: "C14 results", cell: (r) => r.c14_results as string },
      ]} />
    </>
  );
}
