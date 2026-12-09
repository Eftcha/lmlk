import { Suspense } from "react";
import { Thumb } from "@/components/filter-bar";
import { A, Badge, Empty, Section, Skeleton, sortNum, sortText, StatusBadge, Table } from "@/components/app-ui";
import { EditButton, History, ImagesPanel, NewButton, NotFound, PrintButton, RecordSections, Stratigraphy } from "@/components/record";
import { RecordPager } from "@/components/record-pager";
import { DeleteButton } from "@/components/delete-button";
import { RecordShell } from "@/components/record-shell";
import { requireUser } from "@/lib/auth";
import { basketsOfLocus, botanyOfLocus, featuresDugAs, getLocus, listNeighbors, objectsOfLocus, photosFor } from "@/lib/data";
import { fmtBool, fmtDate, fmtNum } from "@/lib/format";
import { listHref, readList, withParam } from "@/lib/list-context";
import { can } from "@/lib/permissions";
import { AddPhotos } from "@/components/photo-upload";
import { editHref, href, hrefForCode } from "@/lib/urls";

type P = PageProps<"/loci/[season]/[area]/[no]">;

export default function Page({ params, searchParams }: P) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Locus params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Locus({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  const user = await requireUser();
  const [p, sp] = await Promise.all([params, searchParams]);
  const s = Number(p.season), a = decodeURIComponent(p.area), no = Number(p.no);
  const l = await getLocus(s, a, no);
  if (!l) return <NotFound what={`Locus ${s}/${a}/L${no}`} />;
  const id = String(l.id);
  // Previous / next: along the list it was opened from, otherwise along the loci of its season and area.
  const list = readList("loci", sp);
  const lp = list ? list.params : { season: String(s), area: a };
  const [baskets, features, objects, botany, photos, nb] = await Promise.all([
    basketsOfLocus(id), featuresDugAs(id), objectsOfLocus(id), botanyOfLocus(id), photosFor("locus", id), listNeighbors("loci", lp, id),
  ]);
  const nbLink = (r: Record<string, unknown> | null) => {
    if (!r) return null;
    const url = href.locus(Number(r.season_code), String(r.area_code), Number(r.locus_no));
    return { href: list ? withParam(url, "list", list.qs) : url, title: String(r.code) };
  };
  const ctx = { season: s, area: a };
  const attached = photos.filter((ph) => ph.file_status === "attached").length;

  return (
    <RecordShell
      entity="locus" id={id} version={Number(l.row_version)}
      crumbs={[{ label: "Loci", href: "/loci" }, { label: `Season ${s}`, href: `/loci?season=${s}` }, { label: a, href: `/loci?season=${s}&area=${encodeURIComponent(a)}` }, { label: `L${no}` }]}
      title={String(l.code)}
      pager={nb && nb.total > 1 ? (
        <RecordPager label={list ? "Loci list" : `Loci of ${s}/${a}`} pos={nb.pos} total={nb.total}
          prev={nbLink(nb.prev)} next={nbLink(nb.next)} backHref={listHref("/loci", list ? list.qs : `season=${s}&area=${encodeURIComponent(a)}`, nb.pos)} />
      ) : null}
      badges={<>
        {l.locus_type ? <Badge tone="primary">{String(l.locus_type)}</Badge> : null}
        {l.phase ? <Badge>Phase {String(l.phase)}</Badge> : null}
        {l.period ? <Badge>{String(l.period)}</Badge> : null}
        <StatusBadge status={l.status} label />
        {l.final_locus_code && l.final_locus_code !== l.code ? (
          <span className="text-muted-foreground">Final locus <A preview href={hrefForCode(String(l.final_locus_code))}>{String(l.final_locus_code)}</A></span>
        ) : null}
      </>}
      actions={<>
        {can(user, "edit", "locus", a) && <AddPhotos entity="locus" id={id} compact />}
        <PrintButton kind="locus" id={id} />
        <NewButton entity="basket" area={a} href={`/new/basket?locus=${id}`}>Basket</NewButton>
        <NewButton entity="feature" area={a} href={`/new/feature?locus=${id}`}>Feature dug as this</NewButton>
        <EditButton entity="locus" href={editHref("locus", id)} area={a} />
        {can(user, "delete", "locus", a) && <DeleteButton kind="locus" id={id} name={`locus ${String(l.code).replace(/^AZK\//, "")}`} />}
      </>}
      facts={[
        ["Square", l.square as string],
        ["Opened", fmtDate(l.date_open)],
        ["Closed", fmtDate(l.date_close)],
        ["Opening level", fmtNum(l.opening_level)],
        ["Closing level", fmtNum(l.closing_level)],
        ["Pottery / faunal", [fmtBool(l.has_pottery), fmtBool(l.has_faunal)].filter(Boolean).join(" / ")],
      ]}
      photos={photos}
      tabs={[
        { key: "details", label: "Details", content: <RecordSections entity="locus" row={l} ctx={ctx} editable={can(user, "edit", "locus", a)} /> },
        { key: "stratigraphy", label: "Stratigraphy", content: <Stratigraphy kind="locus" id={id} editable={can(user, "edit", "locus", a)} /> },
        {
          key: "baskets", label: "Baskets", count: baskets.length, wide: true, content: (
            <Section title="Baskets" aside={`${baskets.length}`}>
              <Table rows={baskets} rowKey={(b) => `${b.basket_no}#${b.dup_no}`} empty="No baskets." columns={[
                { label: "Basket", sortValue: (b) => sortText(b.basket_no), cell: (b) => <A href={href.basket(String(b.basket_no), Number(b.dup_no))}>{String(b.basket_no)}</A> },
                { label: "Date", sortValue: (b) => sortText(b.basket_date), cell: (b) => fmtDate(b.basket_date) },
                { label: "Content", sortValue: (b) => sortText(b.content), cell: (b) => b.content as string },
                { label: "Status", sortValue: (b) => sortText(b.status), cell: (b) => <StatusBadge status={b.status} /> },
                { label: "From", sortValue: (b) => sortNum(b.from_level), cell: (b) => fmtNum(b.from_level), className: "text-right tabular-nums" },
                { label: "Level", sortValue: (b) => sortNum(b.to_level), cell: (b) => fmtNum(b.to_level), className: "text-right tabular-nums" },
                { label: "Pottery reading", sortValue: (b) => sortText(b.readings), cell: (b) => b.readings as string },
                { label: "Objects", sortValue: (b) => sortNum(b.objects), cell: (b) => (Number(b.objects) ? String(b.objects) : ""), className: "text-right" },
                { label: "Sub-basket of", sortValue: (b) => sortText(b.parent), cell: (b) => (b.parent ? <A href={href.basket(String(b.parent))}>{String(b.parent)}</A> : null) },
              ]} />
            </Section>
          ),
        },
        {
          key: "objects", label: "Objects", count: objects.length, wide: true, content: (
            <Section title="Objects" aside={`${objects.length}`}>
              {objects.length ? (
                <Table rows={objects} rowKey={(o) => `${o.object_no}#${o.dup_no}`} columns={[
                  { label: "", cell: (o) => <Thumb id={o.thumb} />, className: "w-12" },
                  { label: "Object no.", sortValue: (o) => sortText(o.object_no), cell: (o) => <A href={href.object(String(o.object_no), Number(o.dup_no))}>{String(o.object_no)}</A> },
                  { label: "Object", sortValue: (o) => sortText(o.object_name), cell: (o) => o.object_name as string },
                  { label: "Material", sortValue: (o) => sortText(o.material), cell: (o) => o.material as string },
                  { label: "Period", sortValue: (o) => sortText(o.period), cell: (o) => o.period as string },
                ]} />
              ) : <Empty>No objects.</Empty>}
            </Section>
          ),
        },
        { key: "images", label: "Images", count: attached, keep: can(user, "edit", "locus", a), content: <ImagesPanel photos={photos} entity="locus" id={id} editable={can(user, "edit", "locus", a)} /> },
        ...(features.length || botany.length ? [{
          key: "related", label: "Features & samples", count: features.length + botany.length, content: (
            <>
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
              {botany.length > 0 && (
                <Section title="Archaeobotany samples">
                  <ul className="flex flex-wrap gap-3 text-sm">
                    {botany.map((b) => (
                      <li key={String(b.id)}>
                        <A href={href.botany(String(b.id))} code={false}>Basket {String(b.basket_no)}</A>
                        <span className="text-muted-foreground"> · {String(b.sample_type ?? "")}{Number(b.c14_relevant) ? " · C14" : ""}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
            </>
          ),
        }] : []),
        { key: "history", label: "History", content: <Section title="Change history"><History entity="locus" id={id} /></Section> },
      ]}
    />
  );
}
