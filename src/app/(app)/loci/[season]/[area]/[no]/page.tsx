import { Suspense } from "react";
import { EditButton, History, NewButton, NotFound, Photos, RecordSections, Stratigraphy } from "@/components/record";
import { Thumb } from "@/components/filter-bar";
import { A, Badge, Empty, KV, PageHeader, Section, Skeleton, StatusBadge, Table } from "@/components/app-ui";
import { basketsOfLocus, botanyOfLocus, featuresDugAs, getLocus, objectsOfLocus } from "@/lib/data";
import { fmtBool, fmtDate, fmtNum } from "@/lib/format";
import { editHref, href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { Crumbs } from "@/components/crumbs";

export default function Page({ params }: PageProps<"/loci/[season]/[area]/[no]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Locus params={params} />
    </Suspense>
  );
}

async function Locus({ params }: { params: PageProps<"/loci/[season]/[area]/[no]">["params"] }) {
  await requireUser();
  const p = await params;
  const s = Number(p.season), a = decodeURIComponent(p.area), no = Number(p.no);
  const l = await getLocus(s, a, no);
  if (!l) return <NotFound what={`Locus ${s}/${a}/L${no}`} />;
  const id = String(l.id);
  const [baskets, features, objects, botany] = await Promise.all([basketsOfLocus(id), featuresDugAs(id), objectsOfLocus(id), botanyOfLocus(id)]);
  const ctx = { season: s, area: a };

  return (
    <div className="space-y-4">
      <PageHeader
        kicker={<Crumbs items={[{ label: "Loci", href: "/loci" }, { label: `Season ${s}`, href: `/loci?season=${s}` }, { label: a, href: `/loci?season=${s}&area=${encodeURIComponent(a)}` }, { label: `L${no}` }]} />}
        title={String(l.code)}
        actions={<><NewButton entity="basket" href={`/new/basket?locus=${id}`}>Basket</NewButton><NewButton entity="feature" href={`/new/feature?locus=${id}`}>Feature dug as this</NewButton><EditButton entity="locus" href={editHref("locus", id)} /></>}
      >
        {l.locus_type ? <Badge tone="blue">{String(l.locus_type)}</Badge> : null}
        {l.phase ? <Badge>Phase {String(l.phase)}</Badge> : null}
        {l.period ? <Badge>{String(l.period)}</Badge> : null}
        <StatusBadge status={l.status} label />
        {l.final_locus_code && l.final_locus_code !== l.code ? (
          <span className="text-muted-foreground">Final locus: <A href={hrefForCode(String(l.final_locus_code))}>{String(l.final_locus_code)}</A></span>
        ) : null}
      </PageHeader>

      <Section title="Summary">
        <KV items={[
          ["Square", l.square as string],
          ["Opened", fmtDate(l.date_open)],
          ["Closed", fmtDate(l.date_close)],
          ["Opening level", fmtNum(l.opening_level)],
          ["Closing level", fmtNum(l.closing_level)],
          ["Baskets", baskets.length],
          ["Objects", objects.length],
          ["Pottery / faunal", [fmtBool(l.has_pottery), fmtBool(l.has_faunal)].filter(Boolean).join(" / ")],
        ]} />
      </Section>

      <Photos entityType="locus" id={id} />
      <RecordSections entity="locus" row={l} ctx={ctx} />
      <Stratigraphy kind="locus" id={id} />

      {features.length > 0 && (
        <Section title="Features dug as this locus">
          <ul className="flex flex-wrap gap-3 text-sm">
            {features.map((f) => (
              <li key={String(f.code) + f.dup_no}>
                <A href={href.feature(Number(f.season_code), String(f.area_code), Number(f.feature_no), Number(f.dup_no))}>{String(f.code)}</A>
                {f.feature_type ? <span className="text-muted-foreground"> · {String(f.feature_type)}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Baskets" aside={`${baskets.length}`}>
        <Table rows={baskets} rowKey={(b) => `${b.basket_no}#${b.dup_no}`} empty="No baskets." columns={[
          { label: "Basket", cell: (b) => <A href={href.basket(String(b.basket_no), Number(b.dup_no))}>{String(b.basket_no)}</A> },
          { label: "Date", cell: (b) => fmtDate(b.basket_date) },
          { label: "Content", cell: (b) => b.content as string },
          { label: "Status", cell: (b) => <StatusBadge status={b.status} /> },
          { label: "From", cell: (b) => fmtNum(b.from_level), className: "text-right tabular-nums" },
          { label: "Level", cell: (b) => fmtNum(b.to_level), className: "text-right tabular-nums" },
          { label: "Pottery reading", cell: (b) => b.readings as string },
          { label: "Objects", cell: (b) => (Number(b.objects) ? String(b.objects) : ""), className: "text-right" },
          { label: "Sub-basket of", cell: (b) => (b.parent ? <A href={href.basket(String(b.parent))}>{String(b.parent)}</A> : null) },
        ]} />
      </Section>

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
          <ul className="flex flex-wrap gap-3 text-sm">
            {botany.map((b) => (
              <li key={String(b.id)}>
                <A href={href.botany(String(b.id))}>Basket {String(b.basket_no)}</A>
                <span className="text-muted-foreground"> · {String(b.sample_type ?? "")}{Number(b.c14_relevant) ? " · C14" : ""}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <History entity="locus" id={id} />
    </div>
  );
}
