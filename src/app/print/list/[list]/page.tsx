import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintCard, type PrintKind } from "@/components/print-card";
import { PrintToolbar } from "@/components/print-toolbar";
import { requireUser } from "@/lib/auth";
import { listAll, type ListName } from "@/lib/data";
import { listParams } from "@/lib/list-context";

export const metadata: Metadata = { title: "Print cards" };

/** Lists whose records print as cards, with the id column of each. */
const LISTS: Partial<Record<ListName, { kind: PrintKind; id: string; what: string }>> = {
  loci: { kind: "locus", id: "l.id", what: "loci" },
  features: { kind: "feature", id: "f.id", what: "features" },
  baskets: { kind: "basket", id: "b.id", what: "baskets" },
  objects: { kind: "object", id: "o.id", what: "objects" },
};
/** At most this many cards at once (a print job of a few hundred pages is already a lot). */
const MAX_CARDS = 300;

type P = PageProps<"/print/list/[list]">;

// /print/list/baskets?season=14&f.content=Pottery — the cards of every record in a list, as it is filtered now, one per page.
export default function Page({ params, searchParams }: P) {
  return (
    <Suspense fallback={<p className="p-8 text-neutral-500">Preparing the cards…</p>}>
      <Cards params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Cards({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  await requireUser();
  const [{ list }, sp] = await Promise.all([params, searchParams]);
  const def = LISTS[list as ListName];
  if (!def) notFound();
  const p = listParams(list as ListName, sp);
  const { rows, total } = await listAll(list as ListName, { ...p, page: undefined }, `${def.id} id`, MAX_CARDS);
  const note = total > rows.length
    ? `Showing the first ${rows.length} of ${total.toLocaleString("en")} ${def.what} — narrow the list to print the rest.`
    : `${total.toLocaleString("en")} ${total === 1 ? def.what.replace(/s$|i$/, (m) => (m === "i" ? "us" : "")) : def.what}, one per page.`;
  const images = sp.img !== "0";
  return (
    <>
      <Suspense fallback={null}><PrintToolbar note={note} /></Suspense>
      {rows.length ? rows.map((r) => <PrintCard key={String(r.id)} kind={def.kind} id={String(r.id)} images={images} />)
        : <p className="p-8 text-neutral-500">No records in this list.</p>}
    </>
  );
}
