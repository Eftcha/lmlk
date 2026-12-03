import { Suspense } from "react";
import type { Metadata } from "next";
import { RecentStrip } from "@/components/recent";
import { columnFilters, FilterBar, Thumb } from "@/components/filter-bar";
import { NewButton } from "@/components/record";
import { SearchSplit } from "@/components/search-split";
import { ListActions } from "@/components/list-actions";
import { A, type Column, columnLabels, PageHeader, Pager, Skeleton, StatusBadge, Table } from "@/components/app-ui";
import { filterKinds, identifiedRecords, listLoci, seasonsAndAreas } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { keep, sortHref, type SP } from "@/lib/params";
import { href } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { listParams, listValue, withParam } from "@/lib/list-context";

export const metadata: Metadata = { title: "Loci" };

export default function Page({ searchParams }: PageProps<"/loci">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Loci" actions={<Suspense fallback={null}><ListActions list="loci" /><NewButton href="/new/locus" entity="locus">New locus</NewButton></Suspense>} />
      <RecentStrip kind="locus" />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = listParams("loci", sp);
  const kinds = filterKinds("loci");
  const [res, opts, found] = await Promise.all([listLoci(p), seasonsAndAreas(), sp.text === "1" ? null : identifiedRecords("loci", p)]);
  // Each locus opens with this list's filters and sort, so its page can step to the previous / next one.
  const list = listValue("loci", sp);
  const columns: Column<(typeof res.rows)[number]>[] = [
    { label: "", cell: (r) => <Thumb id={r.thumb} />, className: "w-12" },
    { label: "Locus", sortKey: "locus", cell: (r) => <A href={withParam(href.locus(Number(r.season_code), String(r.area_code), Number(r.locus_no)), "list", list)}>{String(r.code)}</A> },
    { label: "Square", sortKey: "square", cell: (r) => r.square as string },
    { label: "Type", sortKey: "type", cell: (r) => r.locus_type as string },
    { label: "Phase", sortKey: "phase", cell: (r) => r.phase as string },
    { label: "Period", sortKey: "period", cell: (r) => r.period as string },
    { label: "Opened", sortKey: "opened", cell: (r) => fmtDate(r.date_open) },
    { label: "Baskets", sortKey: "baskets", cell: (r) => String(r.baskets), className: "text-right tabular-nums" },
    { label: "Status", sortKey: "status", cell: (r) => <StatusBadge status={r.status} /> },
    { label: "Description", filterKey: "description", cell: (r) => <span className="line-clamp-2 max-w-md text-muted-foreground">{r.description as string}</span> },
  ];
  return (
    <>
      <FilterBar columns={columnFilters(p.cols, kinds, columnLabels(columns))} sort={{ sort: p.sort, dir: p.dir }} flags={[{ name: "nophase", label: "No phase", on: p.extra.nophase === "1" }]} path="/loci" q={p.q} placeholder="Code, type, phase, period, description…" selects={[
        { name: "season", label: "Season", options: opts.seasons, value: p.season },
        { name: "area", label: "Area", options: opts.areas, value: p.area },
      ]} />
      {found ? (
        <SearchSplit found={found} columns={columns} rowKey={(r) => String(r.id)}
          plainHref={`/loci?${new URLSearchParams({ ...keep(sp, ["q", "season", "area", "sort", "dir"]), text: "1" })}`} />
      ) : (
        <>
      <Pager page={res.page} pages={res.pages} total={res.total} params={keep(sp, ["q", "season", "area", "nophase", "sort", "dir"])} />
      <Table filters={{ list: "loci", kinds, active: p.cols }} rows={res.rows} rowKey={(r) => String(r.id)} sort={{ key: p.sort, dir: p.dir, href: sortHref(sp, ["q", "season", "area", "nophase"]) }} columns={columns} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={keep(sp, ["q", "season", "area", "nophase", "sort", "dir"])} />
        </>
      )}
    </>
  );
}
