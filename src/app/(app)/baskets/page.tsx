import { Suspense } from "react";
import type { Metadata } from "next";
import { RecentStrip } from "@/components/recent";
import { columnFilters, FilterBar } from "@/components/filter-bar";
import { ListActions } from "@/components/list-actions";
import { A, Badge, type Column, columnLabels, PageHeader, Pager, Skeleton, StatusBadge, Table } from "@/components/app-ui";
import { filterKinds, identifiedRecords, listBaskets, seasonsAndAreas, suggestions } from "@/lib/data";
import { fmtDate, fmtNum, STATUS_LABEL } from "@/lib/format";
import { keep, sortHref, type SP } from "@/lib/params";
import { href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { SearchSplit } from "@/components/search-split";
import { listParams, listValue, withParam } from "@/lib/list-context";

export const metadata: Metadata = { title: "Baskets" };

export default function Page({ searchParams }: PageProps<"/baskets">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Baskets" actions={<Suspense fallback={null}><ListActions list="baskets" /></Suspense>} />
      <RecentStrip kind="basket" />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = listParams("baskets", sp);
  const kinds = filterKinds("baskets");
  const [res, opts, sug, found] = await Promise.all([listBaskets(p), seasonsAndAreas(), suggestions("basket", ["content"]), sp.text === "1" ? null : identifiedRecords("baskets", p)]);
  const kept = keep(sp, ["q", "season", "area", "content", "status", "nolocus", "dups", "sort", "dir", "text"]);
  // Each basket opens with the filters and sort of this list, so its page can step to the previous / next one.
  const list = listValue("baskets", sp);
  const columns: Column<(typeof res.rows)[number]>[] = [
    { label: "Basket", sortKey: "basket", cell: (r) => (
      <>
        <A href={withParam(href.basket(String(r.basket_no), Number(r.dup_no)), "list", list)}>{String(r.basket_no)}</A>
        {Number(r.dup_no) > 0 && <> <Badge tone="amber">duplicate #{String(r.dup_no)}</Badge></>}
      </>
    ) },
    { label: "Locus", sortKey: "locus", cell: (r) => <A href={hrefForCode(r.locus as string)}>{r.locus as string}</A> },
    { label: "Date", sortKey: "date", cell: (r) => fmtDate(r.basket_date) },
    { label: "Content", sortKey: "content", cell: (r) => r.content as string },
    { label: "Status", sortKey: "status", cell: (r) => <StatusBadge status={r.status} /> },
    { label: "From", sortKey: "from", cell: (r) => fmtNum(r.from_level), className: "text-right tabular-nums" },
    { label: "Level", sortKey: "level", cell: (r) => fmtNum(r.to_level), className: "text-right tabular-nums" },
    { label: "Pottery reading", filterKey: "readings", cell: (r) => r.readings as string },
    { label: "Sub-basket of", sortKey: "parent", cell: (r) => (r.parent ? <A href={href.basket(String(r.parent))}>{String(r.parent)}</A> : null) },
    { label: "Comment", filterKey: "comment", cell: (r) => <span className="line-clamp-2 max-w-xs text-muted-foreground">{r.comment as string}</span> },
  ];
  return (
    <>
      <FilterBar columns={columnFilters(p.cols, kinds, columnLabels(columns))} sort={{ sort: p.sort, dir: p.dir }} flags={[{ name: "nolocus", label: "No locus", on: p.extra.nolocus === "1" }, { name: "dups", label: "Number used twice", on: p.extra.dups === "1" }]} path="/baskets" q={p.q} placeholder="Basket number, locus, comment…" selects={[
        { name: "season", label: "Season", options: opts.seasons, value: p.season },
        { name: "area", label: "Area", options: opts.areas, value: p.area },
        { name: "content", label: "Content", options: sug.content.slice(0, 40), value: p.extra.content },
        { name: "status", label: "Status", options: Object.keys(STATUS_LABEL), value: p.extra.status },
      ]} />
      {found ? (
        <SearchSplit found={found} columns={columns} rowKey={(r) => String(r.id)}
          plainHref={`/baskets?${new URLSearchParams({ ...keep(sp, ["q", "season", "area", "sort", "dir"]), text: "1" })}`} />
      ) : (
        <>
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
      <Table filters={{ list: "baskets", kinds, active: p.cols }} rows={res.rows} rowKey={(r) => String(r.id)} sort={{ key: p.sort, dir: p.dir, href: sortHref(sp, ["q", "season", "area", "content", "status", "nolocus", "dups"]) }} columns={columns} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
        </>
      )}
    </>
  );
}
