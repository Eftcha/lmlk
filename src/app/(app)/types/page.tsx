import { Suspense } from "react";
import type { Metadata } from "next";
import { RecentStrip } from "@/components/recent";
import { columnFilters, FilterBar, Thumb } from "@/components/filter-bar";
import { NewButton } from "@/components/record";
import { ListActions } from "@/components/list-actions";
import { A, type Column, columnLabels, PageHeader, Pager, Skeleton, Table } from "@/components/app-ui";
import { filterKinds, listTypes } from "@/lib/data";
import { keep, sortHref, type SP } from "@/lib/params";
import { href } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { listParams } from "@/lib/list-context";

export const metadata: Metadata = { title: "Pottery types" };

export default function Page({ searchParams }: PageProps<"/types">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Pottery types" actions={<Suspense fallback={null}><ListActions list="types" cards={false} /><NewButton href="/new/type" entity="pottery_type">New type</NewButton></Suspense>} />
      <RecentStrip kind="pottery_type" />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = listParams("types", sp);
  const kinds = filterKinds("types");
  const res = await listTypes(p);
  const columns: Column<(typeof res.rows)[number]>[] = [
    { label: "", cell: (r) => <Thumb id={r.thumb} />, className: "w-12" },
    { label: "Type", sortKey: "type", cell: (r) => <A href={href.type(String(r.type_code))}>{String(r.type_code)}</A> },
    { label: "Class", sortKey: "class", cell: (r) => r.vessel_class as string },
    { label: "Period", sortKey: "period", cell: (r) => r.period as string },
    { label: "Objects", sortKey: "objects", cell: (r) => String(r.objects), className: "text-right tabular-nums" },
    { label: "Description", filterKey: "description", cell: (r) => <span className="line-clamp-2 max-w-md text-muted-foreground">{r.description as string}</span> },
  ];
  return (
    <>
      <FilterBar columns={columnFilters(p.cols, kinds, columnLabels(columns))} sort={{ sort: p.sort, dir: p.dir }} path="/types" q={p.q} placeholder="Type code, class, period…" selects={[]} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={keep(sp, ["q", "sort", "dir"])} />
      <Table filters={{ list: "types", kinds, active: p.cols }} rows={res.rows} rowKey={(r) => String(r.id)} sort={{ key: p.sort, dir: p.dir, href: sortHref(sp, ["q"]) }} columns={columns} />
    </>
  );
}
