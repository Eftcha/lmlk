import { Suspense } from "react";
import { Thumb } from "@/components/filter-bar";
import { DupNotice, EditButton, History, NewButton, NotFound, Photos, RecordSections } from "@/components/record";
import { A, Badge, Empty, KV, PageHeader, Section, Skeleton, StatusBadge, Table } from "@/components/app-ui";
import { botanyOfBasket, getBasket, objectsOfBasket, readingsOf, subBaskets } from "@/lib/data";
import { fmtDate, fmtNum } from "@/lib/format";
import { str } from "@/lib/params";
import { editHref, href } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { Crumbs } from "@/components/crumbs";

type P = PageProps<"/baskets/[no]">;

export default function Page({ params, searchParams }: P) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Basket params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Basket({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  await requireUser();
  const [p, sp] = await Promise.all([params, searchParams]);
  const no = decodeURIComponent(p.no), dup = Number(str(sp, "dup") ?? 0);
  const b = await getBasket(no, dup);
  if (!b) return <NotFound what={`Basket ${no}`} />;
  const id = String(b.id);
  const [readings, subs, objects, botany] = await Promise.all([readingsOf(id), subBaskets(id), objectsOfBasket(id), botanyOfBasket(id)]);
  const ctx = { season: (b.season_code as number) ?? null, area: (b.area_code as string) ?? null };
  const locusHref = b.locus_code ? href.locus(Number(b.locus_season), String(b.locus_area), Number(b.locus_no)) : null;

  return (
    <div className="space-y-4">
      <PageHeader
        kicker={<Crumbs items={[{ label: "Baskets", href: "/baskets" }, ...(b.season_code ? [{ label: `Season ${String(b.season_code)}`, href: `/baskets?season=${String(b.season_code)}` }] : []), ...(b.area_code ? [{ label: String(b.area_code), href: `/baskets?season=${String(b.season_code ?? "")}&area=${encodeURIComponent(String(b.area_code))}` }] : []), ...(locusHref ? [{ label: `L${String(b.locus_no)}`, href: locusHref }] : []), { label: no }]} />}
        title={`Basket ${no}`}
        actions={<>{!b.parent_basket_id && <NewButton entity="basket" href={`/new/basket?parent=${id}`}>Sub-basket</NewButton>}<NewButton entity="object" href={`/new/object?basket=${id}`}>Object</NewButton><NewButton entity="archaeobotany" href={`/new/sample?basket=${id}`}>Botany sample</NewButton><EditButton entity="basket" href={editHref("basket", id)} /></>}
      >
        {b.content ? <Badge tone="blue">{String(b.content)}</Badge> : null}
        <StatusBadge status={b.status} label />
        <DupNotice dup={dup} copies={Number(b.copies)} what="Basket" />
      </PageHeader>

      <Section title="Summary">
        <KV items={[
          ["Locus", b.locus_code ? <A href={locusHref}>{String(b.locus_code)}</A> : <span className="text-amber-700">No locus linked (FileMaker: {String(b.legacy_locus_text ?? "empty")})</span>],
          ["Locus phase / period", [b.locus_phase, b.locus_period].filter(Boolean).join(" · ")],
          ["Sub-basket of", b.parent_no ? <A href={href.basket(String(b.parent_no), Number(b.parent_dup))}>{String(b.parent_no)}</A> : null],
          ["Date", fmtDate(b.basket_date)],
          ["Square", b.square as string],
          ["From level", fmtNum(b.from_level)],
          ["Level", fmtNum(b.to_level)],
        ]} />
      </Section>

      <RecordSections entity="basket" row={b} ctx={ctx} skip={["Basket"]} />

      <Section title="Pottery reading" aside={b.general_quantity != null ? `General quantity ${String(b.general_quantity)}` : undefined}>
        <Table rows={readings} rowKey={(r) => String(r.seq)} empty="No pottery reading." columns={[
          { label: "#", cell: (r) => String(r.seq), className: "w-8 text-muted-foreground" },
          { label: "Period", cell: (r) => r.period as string },
          { label: "Quantity", cell: (r) => (r.quantity == null ? "" : String(r.quantity)), className: "tabular-nums" },
        ]} />
      </Section>

      {subs.length > 0 && (
        <Section title="Sub-baskets" aside={`${subs.length}`}>
          <Table rows={subs} rowKey={(s) => `${s.basket_no}#${s.dup_no}`} columns={[
            { label: "Basket", cell: (s) => <A href={href.basket(String(s.basket_no), Number(s.dup_no))}>{String(s.basket_no)}</A> },
            { label: "Date", cell: (s) => fmtDate(s.basket_date) },
            { label: "Content", cell: (s) => s.content as string },
            { label: "Status", cell: (s) => <StatusBadge status={s.status} /> },
            { label: "From", cell: (s) => fmtNum(s.from_level) },
            { label: "Level", cell: (s) => fmtNum(s.to_level) },
          ]} />
        </Section>
      )}

      <Section title="Objects" aside={`${objects.length}`}>
        {objects.length ? (
          <Table rows={objects} rowKey={(o) => `${o.object_no}#${o.dup_no}`} columns={[
            { label: "", cell: (o) => <Thumb id={o.thumb} />, className: "w-12" },
            { label: "Object", cell: (o) => <A href={href.object(String(o.object_no), Number(o.dup_no))}>{String(o.object_no)}</A> },
            { label: "Name", cell: (o) => o.object_name as string },
            { label: "Material", cell: (o) => o.material as string },
            { label: "Period", cell: (o) => o.period as string },
          ]} />
        ) : <Empty>No objects.</Empty>}
      </Section>

      {botany.length > 0 && (
        <Section title="Archaeobotany samples">
          <ul className="text-sm">
            {botany.map((a) => (
              <li key={String(a.id)}><A href={href.botany(String(a.id))}>{String(a.sample_type ?? "Sample")}</A>{Number(a.c14_relevant) ? " · C14" : ""}</li>
            ))}
          </ul>
        </Section>
      )}

      <Photos entityType="basket" id={id} />
      <History entity="basket" id={id} />
    </div>
  );
}
