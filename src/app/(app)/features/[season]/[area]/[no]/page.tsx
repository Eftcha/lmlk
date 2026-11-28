import { Suspense } from "react";
import { A, Badge, RefText, Section, Skeleton, sortNum, sortText, Table } from "@/components/app-ui";
import { DupNotice, EditButton, History, ImagesPanel, NotFound, RecordSections, Stratigraphy } from "@/components/record";
import { RecordShell } from "@/components/record-shell";
import { requireUser } from "@/lib/auth";
import { elevationsOf, getFeature, photosFor } from "@/lib/data";
import { fmtDate, fmtNum } from "@/lib/format";
import { str } from "@/lib/params";
import { can } from "@/lib/permissions";
import { linkTexts } from "@/lib/refs";
import { editHref, hrefForCode } from "@/lib/urls";

type P = PageProps<"/features/[season]/[area]/[no]">;

export default function Page({ params, searchParams }: P) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Feature params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Feature({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  const user = await requireUser();
  const [p, sp] = await Promise.all([params, searchParams]);
  const s = Number(p.season), a = decodeURIComponent(p.area), no = Number(p.no), dup = Number(str(sp, "dup") ?? 0);
  const f = await getFeature(s, a, no, dup);
  if (!f) return <NotFound what={`Feature ${s}/${a}/F${no}`} />;
  const id = String(f.id);
  const ctx = { season: s, area: a };
  const [elevations, photos] = await Promise.all([elevationsOf(id), photosFor("feature", id)]);
  const pointLinks = await linkTexts(elevations.map((e) => ({ key: String(e.seq), text: e.point_description as string, ctx })));
  const attached = photos.filter((ph) => ph.file_status === "attached").length;

  return (
    <RecordShell
      entity="feature" id={id} version={Number(f.row_version)}
      crumbs={[{ label: "Features", href: "/features" }, { label: `Season ${s}`, href: `/features?season=${s}` }, { label: a, href: `/features?season=${s}&area=${encodeURIComponent(a)}` }, { label: `F${no}` }]}
      title={String(f.code)}
      badges={<>
        {f.feature_type ? <Badge tone="primary">{String(f.feature_type)}</Badge> : null}
        {f.phase ? <Badge>Phase {String(f.phase)}</Badge> : null}
        {f.period ? <Badge>{String(f.period)}</Badge> : null}
        <DupNotice dup={dup} copies={Number(f.copies)} what="Feature" />
        {f.dug_as_code ? <span className="text-muted-foreground">Dug as <A preview href={hrefForCode(String(f.dug_as_code))}>{String(f.dug_as_code)}</A></span> : null}
      </>}
      actions={<EditButton entity="feature" href={editHref("feature", id)} />}
      facts={[
        ["Square", f.square as string],
        ["Opened", fmtDate(f.open_date)],
        ["Length", f.length as string],
        ["Width", f.width as string],
        ["Depth", f.depth as string],
        ["Elevations", elevations.length ? `${elevations.length} points` : ""],
      ]}
      photos={photos}
      tabs={[
        { key: "details", label: "Details", content: <RecordSections entity="feature" row={f} ctx={ctx} editable={can(user.role, "edit", "feature")} /> },
        {
          key: "elevations", label: "Elevations", count: elevations.length, content: (
            <Section title="Elevations">
              <Table rows={elevations} rowKey={(e) => String(e.seq)} empty="No elevations recorded." columns={[
                { label: "#", sortValue: (e) => sortNum(e.seq), cell: (e) => String(e.seq), className: "w-8 text-muted-foreground" },
                { label: "Elevation", sortValue: (e) => sortNum(e.elevation), cell: (e) => fmtNum(e.elevation), className: "tabular-nums" },
                { label: "Where it was taken", sortValue: (e) => sortText(e.point_description), cell: (e) => <RefText segments={pointLinks[String(e.seq)] ?? []} /> },
              ]} />
            </Section>
          ),
        },
        { key: "stratigraphy", label: "Stratigraphy", content: <Stratigraphy kind="feature" id={id} /> },
        { key: "images", label: "Images", count: attached, content: <ImagesPanel photos={photos} /> },
        { key: "history", label: "History", content: <Section title="Change history"><History entity="feature" id={id} /></Section> },
      ]}
    />
  );
}
