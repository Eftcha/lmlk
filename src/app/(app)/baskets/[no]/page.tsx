import { Suspense } from "react";
import { Thumb } from "@/components/filter-bar";
import { A, Badge, Empty, Section, Skeleton, sortNum, sortText, StatusBadge, Table } from "@/components/app-ui";
import { DupNotice, EditButton, History, ImagesPanel, NewButton, NotFound, RecordSections } from "@/components/record";
import { RecordPager } from "@/components/record-pager";
import { DeleteButton } from "@/components/delete-button";
import { RecordShell } from "@/components/record-shell";
import { RowsEditor } from "@/components/rows-editor";
import { saveReadings } from "@/app/child-actions";
import { requireUser } from "@/lib/auth";
import { basketNeighbors, botanyOfBasket, getBasket, listNeighbors, objectsOfBasket, photosFor, readingPeriods, readingsOf, subBaskets } from "@/lib/data";
import { fmtDate, fmtNum } from "@/lib/format";
import { listHref, readList, withParam } from "@/lib/list-context";
import { str } from "@/lib/params";
import { can } from "@/lib/permissions";
import { editHref, href } from "@/lib/urls";

type P = PageProps<"/baskets/[no]">;

export default function Page({ params, searchParams }: P) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Basket params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Basket({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  const user = await requireUser();
  const [p, sp] = await Promise.all([params, searchParams]);
  const no = decodeURIComponent(p.no), dup = Number(str(sp, "dup") ?? 0);
  const b = await getBasket(no, dup);
  if (!b) return <NotFound what={`Basket ${no}`} />;
  const id = String(b.id);
  // Previous / next: along the baskets list it was opened from, otherwise along the baskets of its locus.
  const list = readList("baskets", sp);
  const [readings, subs, objects, botany, photos, nb, periods] = await Promise.all([readingsOf(id), subBaskets(id), objectsOfBasket(id), botanyOfBasket(id), photosFor("basket", id),
    list ? listNeighbors("baskets", list.params, id) : b.locus_id ? basketNeighbors(String(b.locus_id), id) : null, readingPeriods()]);
  const nbLink = (r: Record<string, unknown> | null) => {
    if (!r) return null;
    const url = href.basket(String(r.basket_no), Number(r.dup_no));
    return { href: list ? withParam(url, "list", list.qs) : url, title: `Basket ${String(r.basket_no)}` };
  };
  const ctx = { season: (b.season_code as number) ?? null, area: (b.area_code as string) ?? null };
  const locusHref = b.locus_code ? href.locus(Number(b.locus_season), String(b.locus_area), Number(b.locus_no)) : null;
  const attached = photos.filter((ph) => ph.file_status === "attached").length;

  return (
    <RecordShell
      entity="basket" id={id} version={Number(b.row_version)}
      crumbs={[
        { label: "Baskets", href: "/baskets" },
        ...(b.season_code ? [{ label: `Season ${String(b.season_code)}`, href: `/baskets?season=${String(b.season_code)}` }] : []),
        ...(b.area_code ? [{ label: String(b.area_code), href: `/baskets?season=${String(b.season_code ?? "")}&area=${encodeURIComponent(String(b.area_code))}` }] : []),
        ...(locusHref ? [{ label: `L${String(b.locus_no)}`, href: locusHref }] : []),
        { label: no },
      ]}
      title={`Basket ${no}`}
      pager={nb && nb.total > 1 ? (
        <RecordPager label={list ? "Baskets list" : `Baskets of L${String(b.locus_no)}`} pos={nb.pos} total={nb.total} prev={nbLink(nb.prev)} next={nbLink(nb.next)}
          backHref={list ? listHref("/baskets", list.qs, nb.pos) : locusHref ? `${locusHref}#baskets` : undefined} />
      ) : null}
      badges={<>
        {b.content ? <Badge tone="primary">{String(b.content)}</Badge> : null}
        <StatusBadge status={b.status} label />
        <DupNotice dup={dup} copies={Number(b.copies)} what="Basket" />
      </>}
      actions={<>
        {!b.parent_basket_id && <NewButton entity="basket" href={`/new/basket?parent=${id}`}>Sub-basket</NewButton>}
        <NewButton entity="object" href={`/new/object?basket=${id}`}>Object</NewButton>
        <NewButton entity="archaeobotany" href={`/new/sample?basket=${id}`}>Botany sample</NewButton>
        <EditButton entity="basket" href={editHref("basket", id)} />
        {can(user.role, "create", "basket") && <DeleteButton kind="basket" id={id} name={`basket ${no}`} />}
      </>}
      facts={[
        ["Locus", b.locus_code ? <A preview href={locusHref}>{String(b.locus_code)}</A> : <span className="text-amber-700 dark:text-amber-400">not linked ({String(b.legacy_locus_text ?? "empty")})</span>],
        ["Locus phase", b.locus_phase as string],
        ["Locus period", b.locus_period as string],
        ["Sub-basket of", b.parent_no ? <A preview href={href.basket(String(b.parent_no), Number(b.parent_dup))}>{String(b.parent_no)}</A> : null],
        ["Date", fmtDate(b.basket_date)],
        ["Square", b.square as string],
        ["From level", fmtNum(b.from_level)],
        ["Level", fmtNum(b.to_level)],
        ["General quantity", b.general_quantity == null ? null : String(b.general_quantity)],
      ]}
      photos={photos}
      tabs={[
        { key: "details", label: "Details", content: <RecordSections entity="basket" row={b} ctx={ctx} editable={can(user.role, "edit", "basket")} /> },
        {
          key: "pottery", label: "Pottery reading", count: readings.length, content: (
            <Section title="Pottery reading" aside={b.general_quantity != null ? `General quantity ${String(b.general_quantity)}` : undefined}>
              <RowsEditor canEdit={can(user.role, "edit", "basket")} save={saveReadings.bind(null, id)} addLabel="Add period"
                emptyRow={{ period: "", quantity: "" }}
                rows={readings.map((r) => ({ period: String(r.period ?? ""), quantity: r.quantity == null ? "" : String(r.quantity) }))}
                columns={[
                  { key: "period", label: "Period", list: periods, placeholder: "LB, IA II…" },
                  { key: "quantity", label: "Quantity", numeric: true, placeholder: "0", className: "w-28" },
                ]}>
                <Table rows={readings} rowKey={(r) => String(r.seq)} empty="No pottery reading." columns={[
                  { label: "#", sortValue: (r) => sortNum(r.seq), cell: (r) => String(r.seq), className: "w-8 text-muted-foreground" },
                  { label: "Period", sortValue: (r) => sortText(r.period), cell: (r) => r.period as string },
                  { label: "Quantity", sortValue: (r) => sortNum(r.quantity), cell: (r) => (r.quantity == null ? "" : String(r.quantity)), className: "tabular-nums" },
                ]} />
              </RowsEditor>
            </Section>
          ),
        },
        ...(subs.length ? [{
          key: "sub-baskets", label: "Sub-baskets", count: subs.length, wide: true, content: (
            <Section title="Sub-baskets">
              <Table rows={subs} rowKey={(s) => `${s.basket_no}#${s.dup_no}`} columns={[
                { label: "Basket", sortValue: (s) => sortText(s.basket_no), cell: (s) => <A href={href.basket(String(s.basket_no), Number(s.dup_no))}>{String(s.basket_no)}</A> },
                { label: "Date", sortValue: (s) => sortText(s.basket_date), cell: (s) => fmtDate(s.basket_date) },
                { label: "Content", sortValue: (s) => sortText(s.content), cell: (s) => s.content as string },
                { label: "Status", sortValue: (s) => sortText(s.status), cell: (s) => <StatusBadge status={s.status} /> },
                { label: "From", sortValue: (s) => sortNum(s.from_level), cell: (s) => fmtNum(s.from_level), className: "tabular-nums" },
                { label: "Level", sortValue: (s) => sortNum(s.to_level), cell: (s) => fmtNum(s.to_level), className: "tabular-nums" },
              ]} />
            </Section>
          ),
        }] : []),
        {
          key: "objects", label: "Objects", count: objects.length, wide: true, content: (
            <Section title="Objects">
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
        ...(botany.length ? [{
          key: "samples", label: "Botany samples", count: botany.length, content: (
            <Section title="Archaeobotany samples">
              <ul className="space-y-1 text-sm">
                {botany.map((a) => (
                  <li key={String(a.id)}><A preview code={false} href={href.botany(String(a.id))}>{String(a.sample_type ?? "Sample")}</A>{Number(a.c14_relevant) ? " · C14" : ""}</li>
                ))}
              </ul>
            </Section>
          ),
        }] : []),
        { key: "images", label: "Images", count: attached, content: <ImagesPanel photos={photos} /> },
        { key: "history", label: "History", content: <Section title="Change history"><History entity="basket" id={id} /></Section> },
      ]}
    />
  );
}
