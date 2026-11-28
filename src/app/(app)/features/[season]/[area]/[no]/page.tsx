import { Suspense } from "react";
import { DupNotice, EditButton, History, NotFound, Photos, RecordSections, Stratigraphy } from "@/components/record";
import { A, Badge, KV, PageHeader, Section, Skeleton, Table } from "@/components/app-ui";
import { elevationsOf, getFeature } from "@/lib/data";
import { fmtDate, fmtNum } from "@/lib/format";
import { str } from "@/lib/params";
import { linkTexts } from "@/lib/refs";
import { RefText } from "@/components/app-ui";
import { editHref, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { Crumbs } from "@/components/crumbs";

type P = PageProps<"/features/[season]/[area]/[no]">;

export default function Page({ params, searchParams }: P) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Feature params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Feature({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  await requireUser();
  const [p, sp] = await Promise.all([params, searchParams]);
  const s = Number(p.season), a = decodeURIComponent(p.area), no = Number(p.no), dup = Number(str(sp, "dup") ?? 0);
  const f = await getFeature(s, a, no, dup);
  if (!f) return <NotFound what={`Feature ${s}/${a}/F${no}`} />;
  const id = String(f.id);
  const ctx = { season: s, area: a };
  const elevations = await elevationsOf(id);
  const pointLinks = await linkTexts(elevations.map((e) => ({ key: String(e.seq), text: e.point_description as string, ctx })));

  return (
    <div className="space-y-4">
      <PageHeader
        kicker={<Crumbs items={[{ label: "Features", href: "/features" }, { label: `Season ${s}`, href: `/features?season=${s}` }, { label: a, href: `/features?season=${s}&area=${encodeURIComponent(a)}` }, { label: `F${no}` }]} />}
        title={String(f.code)}
        actions={<EditButton entity="feature" href={editHref("feature", id)} />}
      >
        {f.feature_type ? <Badge tone="blue">{String(f.feature_type)}</Badge> : null}
        {f.phase ? <Badge>Phase {String(f.phase)}</Badge> : null}
        {f.period ? <Badge>{String(f.period)}</Badge> : null}
        <DupNotice dup={dup} copies={Number(f.copies)} what="Feature" />
        {f.dug_as_code ? <span className="text-muted-foreground">Dug as <A href={hrefForCode(String(f.dug_as_code))}>{String(f.dug_as_code)}</A></span> : null}
      </PageHeader>

      <Section title="Summary">
        <KV items={[
          ["Square", f.square as string],
          ["Opened", fmtDate(f.open_date)],
          ["Length", f.length as string],
          ["Width", f.width as string],
          ["Depth", f.depth as string],
          ["Elevations", elevations.length ? `${elevations.length} points` : ""],
        ]} />
      </Section>

      <Photos entityType="feature" id={id} />
      <RecordSections entity="feature" row={f} ctx={ctx} />

      <Section title="Elevations">
        <Table rows={elevations} rowKey={(e) => String(e.seq)} empty="No elevations recorded." columns={[
          { label: "#", cell: (e) => String(e.seq), className: "w-8 text-muted-foreground" },
          { label: "Elevation", cell: (e) => fmtNum(e.elevation), className: "tabular-nums" },
          { label: "Where it was taken", cell: (e) => <RefText segments={pointLinks[String(e.seq)] ?? []} /> },
        ]} />
      </Section>

      <Stratigraphy kind="feature" id={id} />
      <History entity="feature" id={id} />
    </div>
  );
}
