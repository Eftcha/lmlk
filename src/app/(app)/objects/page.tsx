import { Suspense } from "react";
import type { Metadata } from "next";
import { columnFilters, FilterBar, Thumb } from "@/components/filter-bar";
import { A, Badge, type Column, columnLabels, PageHeader, Pager, Skeleton, Table } from "@/components/app-ui";
import { filterKinds, listObjects, seasonsAndAreas, suggestions } from "@/lib/data";
import { keep, sortHref, type SP } from "@/lib/params";
import { href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { listParams, listValue, withParam } from "@/lib/list-context";

export const metadata: Metadata = { title: "Objects" };

export default function Page({ searchParams }: PageProps<"/objects">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Objects" />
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
  const [res, opts, sug] = await Promise.all([listObjects(p), seasonsAndAreas(), suggestions("find_object", ["object_name"])]);
  const kept = keep(sp, ["q", "season", "area", "name", "sort", "dir"]);
  // Each object opens with the filters and sort of this list, so its page can step to the previous / next one.
  const list = listValue("objects", sp);
  const columns: Column<(typeof res.rows)[number]>[] = [
    { label: "", cell: (r) => <Thumb id={r.thumb} />, className: "w-12" },
    { label: "Object", sortKey: "object", cell: (r) => (
      <>
        <A href={r.object_no ? withParam(href.object(String(r.object_no), Number(r.dup_no)), "list", list) : null}>{String(r.object_no ?? "—")}</A>
        {Number(r.dup_no) > 0 && <> <Badge tone="amber">duplicate #{String(r.dup_no)}</Badge></>}
      </>
    ) },
    { label: "Name", sortKey: "name", cell: (r) => r.object_name as string },
    { label: "Material", sortKey: "material", cell: (r) => r.material as string },
    { label: "Type", sortKey: "type", cell: (r) => (r.type_code ? <A href={href.type(String(r.type_code))}>{String(r.type_code)}</A> : null) },
    { label: "Period", sortKey: "period", cell: (r) => r.period as string },
    { label: "Locus", sortKey: "locus", cell: (r) => <A href={hrefForCode(r.locus as string)}>{r.locus as string}</A> },
    { label: "Description", filterKey: "description", cell: (r) => <span className="line-clamp-2 max-w-sm text-muted-foreground">{r.description as string}</span> },
  ];
  return (
    <>
      <FilterBar columns={columnFilters(p.cols, kinds, columnLabels(columns))} sort={{ sort: p.sort, dir: p.dir }} path="/objects" q={p.q} placeholder="Object number, name, material, storage…" selects={[
        { name: "season", label: "Season", options: opts.seasons, value: p.season },
        { name: "area", label: "Area", options: opts.areas, value: p.area },
        { name: "name", label: "Object", options: sug.object_name.slice(0, 80).sort(), value: p.extra.name },
      ]} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
      <Table filters={{ list: "objects", kinds, active: p.cols }} rows={res.rows} rowKey={(r) => String(r.id)} sort={{ key: p.sort, dir: p.dir, href: sortHref(sp, ["q", "season", "area", "name"]) }} columns={columns} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
    </>
  );
}
