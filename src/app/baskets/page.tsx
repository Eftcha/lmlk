import { Suspense } from "react";
import type { Metadata } from "next";
import { FilterBar } from "@/components/filter-bar";
import { A, Badge, PageHeader, Pager, Skeleton, Table } from "@/components/ui";
import { listBaskets, seasonsAndAreas, suggestions } from "@/lib/data";
import { fmtDate, fmtNum, STATUS_LABEL } from "@/lib/format";
import { keep, str, type SP } from "@/lib/params";
import { href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Baskets" };

export default function Page({ searchParams }: PageProps<"/baskets">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Baskets" />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = { q: str(sp, "q"), season: str(sp, "season"), area: str(sp, "area"), page: str(sp, "page"),
    extra: { content: str(sp, "content"), status: str(sp, "status") } };
  const [res, opts, sug] = await Promise.all([listBaskets(p), seasonsAndAreas(), suggestions("basket", ["content"])]);
  const kept = keep(sp, ["q", "season", "area", "content", "status"]);
  return (
    <>
      <FilterBar path="/baskets" q={p.q} placeholder="Basket number, locus, comment…" selects={[
        { name: "season", label: "Season", options: opts.seasons, value: p.season },
        { name: "area", label: "Area", options: opts.areas, value: p.area },
        { name: "content", label: "Content", options: sug.content.slice(0, 40), value: p.extra.content },
        { name: "status", label: "Status", options: Object.keys(STATUS_LABEL), value: p.extra.status },
      ]} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
      <Table rows={res.rows} rowKey={(r) => String(r.id)} columns={[
        { label: "Basket", cell: (r) => (
          <>
            <A href={href.basket(String(r.basket_no), Number(r.dup_no))}>{String(r.basket_no)}</A>
            {Number(r.dup_no) > 0 && <> <Badge tone="amber">duplicate #{String(r.dup_no)}</Badge></>}
          </>
        ) },
        { label: "Locus", cell: (r) => <A href={hrefForCode(r.locus as string)}>{r.locus as string}</A> },
        { label: "Date", cell: (r) => fmtDate(r.basket_date) },
        { label: "Content", cell: (r) => r.content as string },
        { label: "Status", cell: (r) => (r.status ? <Badge>{String(r.status)}</Badge> : null) },
        { label: "From", cell: (r) => fmtNum(r.from_level), className: "text-right tabular-nums" },
        { label: "Level", cell: (r) => fmtNum(r.to_level), className: "text-right tabular-nums" },
        { label: "Pottery reading", cell: (r) => r.readings as string },
        { label: "Sub-basket of", cell: (r) => (r.parent ? <A href={href.basket(String(r.parent))}>{String(r.parent)}</A> : null) },
        { label: "Comment", cell: (r) => <span className="line-clamp-2 max-w-xs text-zinc-600 dark:text-zinc-400">{r.comment as string}</span> },
      ]} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={kept} />
    </>
  );
}
