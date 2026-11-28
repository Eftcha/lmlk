import { Suspense } from "react";
import type { Metadata } from "next";
import { FilterBar, Thumb } from "@/components/filter-bar";
import { NewButton } from "@/components/record";
import { A, PageHeader, Pager, Skeleton, Table } from "@/components/ui";
import { listTypes } from "@/lib/data";
import { keep, str, type SP } from "@/lib/params";
import { href } from "@/lib/urls";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Pottery types" };

export default function Page({ searchParams }: PageProps<"/types">) {
  return (
    <div className="space-y-4">
      <PageHeader title="Pottery types" actions={<Suspense fallback={null}><NewButton href="/new/type" entity="pottery_type">New type</NewButton></Suspense>} />
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const p = { q: str(sp, "q"), page: str(sp, "page") };
  const res = await listTypes(p);
  return (
    <>
      <FilterBar path="/types" q={p.q} placeholder="Type code, class, period…" selects={[]} />
      <Pager page={res.page} pages={res.pages} total={res.total} params={keep(sp, ["q"])} />
      <Table rows={res.rows} rowKey={(r) => String(r.id)} columns={[
        { label: "", cell: (r) => <Thumb id={r.thumb} />, className: "w-12" },
        { label: "Type", cell: (r) => <A href={href.type(String(r.type_code))}>{String(r.type_code)}</A> },
        { label: "Class", cell: (r) => r.vessel_class as string },
        { label: "Period", cell: (r) => r.period as string },
        { label: "Objects", cell: (r) => String(r.objects), className: "text-right tabular-nums" },
        { label: "Description", cell: (r) => <span className="line-clamp-2 max-w-md text-zinc-600 dark:text-zinc-400">{r.description as string}</span> },
      ]} />
    </>
  );
}
