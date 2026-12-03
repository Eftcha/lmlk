import { Suspense } from "react";
import type { Metadata } from "next";
import { RecentStrip } from "@/components/recent";
import { columnFilters, FilterBar, Thumb } from "@/components/filter-bar";
import { ListActions } from "@/components/list-actions";
import { A, Badge, type Column, columnLabels, PageHeader, Pager, Skeleton, Table } from "@/components/app-ui";
import { filterKinds, identifiedRecords, listObjects, seasonsAndAreas, suggestions } from "@/lib/data";
import { keep, sortHref, type SP } from "@/lib/params";
import { href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { SearchSplit } from "@/components/search-split";
import { listParams, listValue, withParam } from "@/lib/list-context";

export const metadata: Metadata = { title: "Objects" };

export default function Page({ searchParams }: PageProps<"/objects">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Objects" actions={<Suspense fallback={null}><ListActions list="objects" /></Suspense>} />
      <RecentStrip kind="object" />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = listParams("objects", sp);
  const kinds = filterKinds("objects");
  const [res, opts, sug, found] = await Promise.all([listObjects(p), seasonsAndAreas(), suggestions("find_object", ["object_name"]), sp.text === "1" ? null : identifiedRecords("objects", p)]);
  const kept = keep(sp, ["q", "season", "area", "name", "sort", "dir", "text"]);
  // Each object opens with the filters and sort of this list, so its page can step to the previous / next one.
  const list = listValue("objects", sp);
  const columns: Column<(typeof res.rows)[number]>[] = [
    { label: "", cell: (r) => <Thumb id={r.thumb} />, className: "w-12" },
    { label: "Object no.", sortKey: "object", cell: (r) => (
      <>
        <A href={r.object_no ? withParam(href.object(String(r.object_no), Number(r.dup_no)), "list", list) : null}>{String(r.object_no ?? "—")}</A>
        {Number(r.dup_no) > 0 && <> <Badge tone="amber">duplicate #{String(r.dup_no)}</Badge></>}
      </>
    ) },
    { label: "Object", sortKey: "name", cell: (r) => <span className="font-medium">{r.object_name as string}</span> },
    { label: "Material", sortKey: "material", cell: (r) => r.material as string },
    { label: "Period", sortKey: "period", cell: (r) => r.period as string },
    { label: "Locus", sortKey: "locus", cell: (r) => <A href={hrefForCode(r.locus as string)}>{r.locus as string}</A> },
    { label: "Description", filterKey: "description", cell: (r) => <span className="line-clamp-2 max-w-sm text-muted-foreground">{r.description as string}</span> },
  ];
  return (
    <>
      <FilterBar columns={columnFilters(p.cols, kinds, columnLabels(columns))} sort={{ sort: p.sort, dir: p.dir }} path="/objects" q={p.q} placeholder="Object number, object, material, storage…" selects={[
        { name: "season", label: "Season", options: opts.seasons, value: p.season },
        { name: "area", label: "Area", options: opts.areas, value: p.area },
        { name: "name", label: "Object", options: [...sug.object_name].sort((x, y) => x.localeCompare(y, "en", { sensitivity: "base" })), value: p.extra.name },
      ]} />
      {found ? (
        <SearchSplit found={found} columns={columns} rowKey={(r) => String(r.id)}
          plainHref={`/objects?${new URLSearchParams({ ...keep(sp, ["q", "season", "area", "sort", "dir"]), text: "1" })}`} />
      ) : (
        <>
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
      <Table filters={{ list: "objects", kinds, active: p.cols }} rows={res.rows} rowKey={(r) => String(r.id)} sort={{ key: p.sort, dir: p.dir, href: sortHref(sp, ["q", "season", "area", "name"]) }} columns={columns} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
        </>
      )}
    </>
  );
}
