import { Suspense } from "react";
import { Thumb } from "@/components/filter-bar";
import { A, Badge, Empty, Section, Skeleton, sortNum, sortText, StatusBadge, Table } from "@/components/app-ui";
import { DupNotice, EditButton, History, ImagesPanel, NewButton, NotFound, PrintButton, RecordSections } from "@/components/record";
import { RecordPager } from "@/components/record-pager";
import { DeleteButton } from "@/components/delete-button";
import { RecordShell } from "@/components/record-shell";
import { RowsEditor } from "@/components/rows-editor";
import { saveBasketLevels, saveReadings } from "@/app/child-actions";
import { requireUser } from "@/lib/auth";
import { basketLevelsOf, basketNeighbors, botanyOfBasket, getBasket, listNeighbors, objectsOfBasket, photosFor, readingPeriods, readingsOf, subBaskets } from "@/lib/data";
import { fmtDate, fmtNum } from "@/lib/format";
import { listHref, readList, withParam } from "@/lib/list-context";
import { str } from "@/lib/params";
import { can } from "@/lib/permissions";
import { AddPhotos } from "@/components/photo-upload";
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
  const [readings, subs, objects, botany, photos, nb, periods, levels] = await Promise.all([readingsOf(id), subBaskets(id), objectsOfBasket(id), botanyOfBasket(id), photosFor("basket", id),
    list ? listNeighbors("baskets", list.params, id) : b.locus_id ? basketNeighbors(String(b.locus_id), id) : null, readingPeriods(), basketLevelsOf(id)]);
  const canEdit = can(user, "edit", "basket", (b.area_code as string | null) ?? null);
  // Summary: From level = the highest upper level, Level = the lowest lower level (as in the lists); a small
  // marker when several were measured (a sloping surface). Coordinates are on the Levels tab only.
  const lv = (k: "from" | "to") => levels.filter((l) => l.kind === k && l.level != null).map((l) => Number(l.level));
  const tops = lv("from"), bottoms = lv("to");
  const levelFact = (vals: number[], pick: number | null, what: string) => (pick === null ? null : (
    <span className="inline-flex items-center gap-1.5">
      {fmtNum(pick)}
      {vals.length > 1 && (
        <a href="#levels" className="rounded-full bg-accent px-1.5 text-[11px] font-medium text-accent-foreground hover:underline"
          title={`${vals.length} ${what} measured, from ${fmtNum(Math.min(...vals))} to ${fmtNum(Math.max(...vals))}`}>×{vals.length}</a>
      )}
    </span>
  ));
  const pottery = (
    <Section title="Pottery reading" aside={b.general_quantity != null ? `General quantity ${String(b.general_quantity)}` : undefined}>
      <RowsEditor canEdit={canEdit} save={saveReadings.bind(null, id)} addLabel="Add period"
        emptyRow={{ period: "", quantity: "" }}
        rows={readings.map((r) => ({ period: String(r.period ?? ""), quantity: r.quantity == null ? "" : String(r.quantity) }))}
        columns={[
          { key: "period", label: "Period", list: periods, placeholder: "LB, IA II…" },
          { key: "quantity", label: "Quantity", numeric: true, placeholder: "0", className: "w-28" },
        ]}>
        <Table rows={readings} rowKey={(r) => String(r.seq)} empty="No pottery reading." columns={[
          { label: "Period", sortValue: (r) => sortText(r.period), cell: (r) => r.period as string },
          { label: "Quantity", sortValue: (r) => sortNum(r.quantity), cell: (r) => (r.quantity == null ? "" : String(r.quantity)), className: "tabular-nums" },
        ]} />
      </RowsEditor>
    </Section>
  );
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
        {can(user, "edit", "basket", (b.area_code as string | null) ?? null) && <AddPhotos entity="basket" id={id} compact />}
        <PrintButton kind="basket" id={id} />
        {!b.parent_basket_id && <NewButton entity="basket" area={(b.area_code as string | null) ?? null} href={`/new/basket?parent=${id}`}>Sub-basket</NewButton>}
        <NewButton entity="object" area={(b.area_code as string | null) ?? null} href={`/new/object?basket=${id}`}>Object</NewButton>
        <NewButton entity="archaeobotany" area={(b.area_code as string | null) ?? null} href={`/new/sample?basket=${id}`}>Botany sample</NewButton>
        <EditButton entity="basket" href={editHref("basket", id)} area={(b.area_code as string | null) ?? null} />
        {can(user, "delete", "basket", (b.area_code as string | null) ?? null) && <DeleteButton kind="basket" id={id} name={`basket ${no}`} />}
      </>}
      facts={[
        ["Locus", b.locus_code ? <A preview href={locusHref}>{String(b.locus_code)}</A> : <span className="text-amber-700 dark:text-amber-400">not linked ({String(b.legacy_locus_text ?? "empty")})</span>],
        ["Locus phase", b.locus_phase as string],
        ["Locus period", b.locus_period as string],
        ["Sub-basket of", b.parent_no ? <A preview href={href.basket(String(b.parent_no), Number(b.parent_dup))}>{String(b.parent_no)}</A> : null],
        ["Date", fmtDate(b.basket_date)],
        ["Square", b.square as string],
        ["From level", levelFact(tops, tops.length ? Math.max(...tops) : null, "upper levels")],
        ["Level", levelFact(bottoms, bottoms.length ? Math.min(...bottoms) : null, "lower levels")],
        ["General quantity", b.general_quantity == null ? null : String(b.general_quantity)],
      ]}
      photos={photos}
      asideExtra={
        <section className="rounded-xl border bg-card p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Objects{objects.length ? ` (${objects.length})` : ""}</h2>
            <NewButton entity="object" area={(b.area_code as string | null) ?? null} href={`/new/object?basket=${id}`}>Object</NewButton>
          </div>
          {objects.length ? (
            <ul className="space-y-1.5 text-sm">
              {objects.slice(0, 12).map((o) => (
                <li key={`${o.object_no}#${o.dup_no}`} className="flex items-baseline gap-2">
                  <A preview href={href.object(String(o.object_no), Number(o.dup_no))}>{String(o.object_no)}</A>
                  <span className="min-w-0 truncate text-muted-foreground">{[o.object_name, o.material].filter(Boolean).join(" · ")}</span>
                </li>
              ))}
              {objects.length > 12 && <li><a href="#objects" className="text-xs text-primary hover:underline">All {objects.length} objects</a></li>}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No objects yet.</p>}
        </section>
      }
      tabs={[
        { key: "details", label: "Details", content: <><RecordSections entity="basket" row={b} ctx={ctx} editable={canEdit} />{pottery}</> },
        {
          key: "levels", label: "Levels", count: levels.length, content: (
            <Section title="Levels">
              <RowsEditor canEdit={canEdit} save={saveBasketLevels.bind(null, id)} addLabel="Add level"
                emptyRow={{ kind: "to", level: "", easting: "", northing: "", note: "" }}
                rows={levels.map((l) => ({
                  kind: String(l.kind), level: l.level == null ? "" : String(Number(l.level)), easting: l.easting == null ? "" : String(Number(l.easting)),
                  northing: l.northing == null ? "" : String(Number(l.northing)), note: String(l.note ?? ""),
                }))}
                columns={[
                  { key: "kind", label: "Type", options: [["from", "From level (upper)"], ["to", "Level (lower)"]], className: "w-44" },
                  { key: "level", label: "Level", numeric: true, placeholder: "339.64", className: "w-28" },
                  { key: "easting", label: "Easting (ITM)", numeric: true, placeholder: "194033.21", className: "w-36" },
                  { key: "northing", label: "Northing (ITM)", numeric: true, placeholder: "623137.76", className: "w-36" },
                  { key: "note", label: "Note", placeholder: "NE corner…" },
                ]}>
                <Table rows={levels} rowKey={(l) => String(l.seq)} empty="No levels recorded." columns={[
                  { label: "Type", sortValue: (l) => sortText(l.kind), cell: (l) => (l.kind === "to" ? "Level (lower)" : "From level (upper)") },
                  { label: "Level", sortValue: (l) => sortNum(l.level), cell: (l) => fmtNum(l.level), className: "tabular-nums" },
                  { label: "Easting (ITM)", sortValue: (l) => sortNum(l.easting), cell: (l) => (l.easting == null ? "" : Number(l.easting).toFixed(2)), className: "tabular-nums" },
                  { label: "Northing (ITM)", sortValue: (l) => sortNum(l.northing), cell: (l) => (l.northing == null ? "" : Number(l.northing).toFixed(2)), className: "tabular-nums" },
                  { label: "Note", sortValue: (l) => sortText(l.note), cell: (l) => l.note as string },
                ]} />
              </RowsEditor>
              <p className="mt-3 text-xs text-muted-foreground">The summary and the lists show the highest From level and the lowest Level.</p>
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
        { key: "images", label: "Images", count: attached, keep: can(user, "edit", "basket", (b.area_code as string | null) ?? null), content: <ImagesPanel photos={photos} entity="basket" id={id} editable={can(user, "edit", "basket", (b.area_code as string | null) ?? null)} /> },
        { key: "history", label: "History", content: <Section title="Change history"><History entity="basket" id={id} /></Section> },
      ]}
    />
  );
}
