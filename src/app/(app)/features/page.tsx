import { Suspense } from "react";
import type { Metadata } from "next";
import { RecentStrip } from "@/components/recent";
import { columnFilters, FilterBar, Thumb } from "@/components/filter-bar";
import { NewButton } from "@/components/record";
import { SearchSplit } from "@/components/search-split";
import { ListActions } from "@/components/list-actions";
import { A, Badge, type Column, columnLabels, PageHeader, Pager, Skeleton, Table } from "@/components/app-ui";
import { filterKinds, identifiedRecords, listFeatures, seasonsAndAreas, suggestions } from "@/lib/data";
import { keep, sortHref, type SP } from "@/lib/params";
import { href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { listParams, listValue, withParam } from "@/lib/list-context";

export const metadata: Metadata = { title: "Features" };

export default function Page({ searchParams }: PageProps<"/features">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Features" actions={<Suspense fallback={null}><ListActions list="features" /><NewButton href="/new/feature" entity="feature">New feature</NewButton></Suspense>} />
      <RecentStrip kind="feature" />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = listParams("features", sp);
  const kinds = filterKinds("features");
  // Each feature opens with the filters and sort of this list, so its page can step to the previous / next one.
  const list = listValue("features", sp);
  const [res, opts, sug, found] = await Promise.all([listFeatures(p), seasonsAndAreas(), suggestions("feature", ["feature_type"]), sp.text === "1" ? null : identifiedRecords("features", p)]);
  const kept = keep(sp, ["q", "season", "area", "type", "sort", "dir", "text"]);
  const columns: Column<(typeof res.rows)[number]>[] = [
    { label: "", cell: (r) => <Thumb id={r.thumb} />, className: "w-12" },
    { label: "Feature", sortKey: "feature", cell: (r) => (
      <>
        <A href={withParam(href.feature(Number(r.season_code), String(r.area_code), Number(r.feature_no), Number(r.dup_no)), "list", list)}>{String(r.code)}</A>
        {Number(r.dup_no) > 0 && <> <Badge tone="amber">duplicate #{String(r.dup_no)}</Badge></>}
      </>
    ) },
    { label: "Type", sortKey: "type", cell: (r) => r.feature_type as string },
    { label: "Square", sortKey: "square", cell: (r) => r.square as string },
    { label: "Phase", sortKey: "phase", cell: (r) => r.phase as string },
    { label: "Period", sortKey: "period", cell: (r) => r.period as string },
    { label: "Dug as", sortKey: "dug_as", cell: (r) => <A href={hrefForCode(r.dug_as as string)}>{r.dug_as as string}</A> },
    { label: "Description", filterKey: "description", cell: (r) => <span className="line-clamp-2 max-w-md text-muted-foreground">{r.description as string}</span> },
  ];
  return (
    <>
      <FilterBar columns={columnFilters(p.cols, kinds, columnLabels(columns))} sort={{ sort: p.sort, dir: p.dir }} path="/features" q={p.q} placeholder="Code, type, phase, description…" selects={[
        { name: "season", label: "Season", options: opts.seasons, value: p.season },
        { name: "area", label: "Area", options: opts.areas, value: p.area },
        { name: "type", label: "Type", options: sug.feature_type.slice(0, 60).sort(), value: p.extra.type },
      ]} />
      {found ? (
        <SearchSplit found={found} columns={columns} rowKey={(r) => String(r.id)}
          plainHref={`/features?${new URLSearchParams({ ...keep(sp, ["q", "season", "area", "sort", "dir"]), text: "1" })}`} />
      ) : (
        <>
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
      <Table filters={{ list: "features", kinds, active: p.cols }} rows={res.rows} rowKey={(r) => String(r.id)} sort={{ key: p.sort, dir: p.dir, href: sortHref(sp, ["q", "season", "area", "type"]) }} columns={columns} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
        </>
      )}
    </>
  );
}
