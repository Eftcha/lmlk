import { Suspense } from "react";
import { A, Badge, Section, Skeleton, sortNum, sortText, Table } from "@/components/app-ui";
import { DupNotice, EditButton, History, ImagesPanel, NotFound, PrintButton, RecordSections } from "@/components/record";
import { RecordPager } from "@/components/record-pager";
import { DeleteButton } from "@/components/delete-button";
import { RecordShell } from "@/components/record-shell";
import { requireUser } from "@/lib/auth";
import { getObject, joinsOf, listNeighbors, objectNeighbors, photosFor } from "@/lib/data";
import { fmtNum } from "@/lib/format";
import { listHref, readList, withParam } from "@/lib/list-context";
import { str } from "@/lib/params";
import { can } from "@/lib/permissions";
import { AddPhotos } from "@/components/photo-upload";
import { editHref, href, hrefForCode } from "@/lib/urls";

type P = PageProps<"/objects/[...no]">;

export default function Page({ params, searchParams }: P) {
  return (
    <Suspense fallback={<Skeleton />}>
      <ObjectRecord params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ObjectRecord({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  const user = await requireUser();
  const [p, sp] = await Promise.all([params, searchParams]);
  const objectNo = p.no.map(decodeURIComponent).join("/");
  const dup = Number(str(sp, "dup") ?? 0);
  const o = await getObject(objectNo, dup);
  if (!o) return <NotFound what={`Object ${objectNo}`} />;
  const id = String(o.id);
  // Previous / next: along the objects list it was opened from, otherwise along the objects of its basket.
  const list = readList("objects", sp);
  const [joins, photos, nb] = await Promise.all([joinsOf(id), photosFor("object", id),
    list ? listNeighbors("objects", list.params, id) : o.basket_id ? objectNeighbors(String(o.basket_id), id) : null]);
  const nbLink = (r: Record<string, unknown> | null) => {
    if (!r?.object_no) return null;
    const url = href.object(String(r.object_no), Number(r.dup_no));
    return { href: list ? withParam(url, "list", list.qs) : url, title: `Object ${String(r.object_no)}` };
  };
  const basketHref = o.basket_no ? href.basket(String(o.basket_no), Number(o.basket_dup)) : null;
  const ctx = { season: (o.season_code as number) ?? null, area: (o.area_code as string) ?? null };
  const attached = photos.filter((ph) => ph.file_status === "attached").length;

  return (
    <RecordShell
      entity="object" id={id} version={Number(o.row_version)}
      crumbs={[
        { label: "Objects", href: "/objects" },
        ...(o.locus_code ? [{ label: String(o.locus_code).replace(/^AZK\//, ""), href: hrefForCode(String(o.locus_code)) ?? undefined }] : []),
        ...(o.basket_no ? [{ label: `Basket ${String(o.basket_no)}`, href: href.basket(String(o.basket_no), Number(o.basket_dup)) }] : []),
        { label: objectNo },
      ]}
      pager={nb && nb.total > 1 ? (
        <RecordPager label={list ? "Objects list" : `Objects of basket ${String(o.basket_no)}`} pos={nb.pos} total={nb.total}
          prev={nbLink(nb.prev)} next={nbLink(nb.next)}
          backHref={list ? listHref("/objects", list.qs, nb.pos) : basketHref ? `${basketHref}#objects` : undefined} />
      ) : null}
      title={<>{objectNo} <span className="font-sans text-lg font-normal text-muted-foreground">{String(o.object_name ?? "")}</span></>}
      badges={<>
        {o.material ? <Badge tone="primary">{String(o.material)}</Badge> : null}
        {o.period ? <Badge>{String(o.period)}</Badge> : null}
        <DupNotice dup={dup} copies={Number(o.copies)} what="Object" />
      </>}
      actions={<>
        {can(user, "edit", "object", ctx.area) && <AddPhotos entity="object" id={id} compact />}
        <PrintButton kind="object" id={id} />
        <EditButton entity="object" href={editHref("object", id)} area={ctx.area} />
        {can(user, "delete", "object", ctx.area) && <DeleteButton kind="object" id={id} name={`object ${objectNo}`} />}
      </>}
      facts={[
        ["Basket", o.basket_no ? <A preview href={href.basket(String(o.basket_no), Number(o.basket_dup))}>{String(o.basket_no)}</A> : <span className="text-amber-700 dark:text-amber-400">not found</span>],
        ["Locus", o.locus_code ? <A preview href={hrefForCode(String(o.locus_code))}>{String(o.locus_code)}</A> : null],
        ["Locus phase", o.locus_phase as string],
        ["Pottery type", o.type_code ? <A preview href={href.type(String(o.type_code))}>{String(o.type_code)}</A> : null],
        ["Level", fmtNum(o.level) || (o.level_raw as string)],
        ["Storage", o.storage_location as string],
      ]}
      photos={photos}
      tabs={[
        { key: "details", label: "Details", content: <RecordSections entity="object" row={o} ctx={ctx} editable={can(user, "edit", "object", ctx.area)} /> },
        ...(joins.length ? [{
          key: "joins", label: "Joins", count: joins.length, content: (
            <Section title="Joins with fragments from other baskets">
              <Table rows={joins} rowKey={(j) => String(j.seq)} columns={[
                { label: "#", sortValue: (j) => sortNum(j.seq), cell: (j) => String(j.seq), className: "w-8 text-muted-foreground" },
                { label: "Basket", sortValue: (j) => sortText(j.basket_no), cell: (j) => (j.basket_no ? <A preview href={href.basket(String(j.basket_no), Number(j.dup_no))}>{String(j.basket_no)}</A> : <span className="underline decoration-dotted" title="Not matched to a basket">{String(j.joined_basket_text ?? "")}</span>) },
                { label: "Locus of that basket", sortValue: (j) => sortText(j.locus), cell: (j) => <A preview href={hrefForCode(j.locus as string)}>{j.locus as string}</A> },
                { label: "Level / locus (as written)", sortValue: (j) => sortText(j.level_locus), cell: (j) => j.level_locus as string },
              ]} />
            </Section>
          ),
        }] : []),
        { key: "images", label: "Images", count: attached, keep: can(user, "edit", "object", ctx.area), content: <ImagesPanel photos={photos} entity="object" id={id} editable={can(user, "edit", "object", ctx.area)} /> },
        { key: "history", label: "History", content: <Section title="Change history"><History entity="object" id={id} /></Section> },
      ]}
    />
  );
}
