import { Suspense } from "react";
import { DupNotice, EditButton, History, NotFound, Photos, RecordSections } from "@/components/record";
import { A, Badge, KV, PageHeader, Section, Skeleton, Table } from "@/components/app-ui";
import { getObject, joinsOf } from "@/lib/data";
import { fmtNum } from "@/lib/format";
import { str } from "@/lib/params";
import { editHref, href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { Crumbs } from "@/components/crumbs";

type P = PageProps<"/objects/[...no]">;

export default function Page({ params, searchParams }: P) {
  return (
    <Suspense fallback={<Skeleton />}>
      <ObjectRecord params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ObjectRecord({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  await requireUser();
  const [p, sp] = await Promise.all([params, searchParams]);
  const objectNo = p.no.map(decodeURIComponent).join("/");
  const dup = Number(str(sp, "dup") ?? 0);
  const o = await getObject(objectNo, dup);
  if (!o) return <NotFound what={`Object ${objectNo}`} />;
  const id = String(o.id);
  const joins = await joinsOf(id);
  const ctx = { season: (o.season_code as number) ?? null, area: (o.area_code as string) ?? null };

  return (
    <div className="space-y-4">
      <PageHeader
        kicker={<Crumbs items={[{ label: "Objects", href: "/objects" }, ...(o.locus_code ? [{ label: String(o.locus_code).replace(/^AZK\//, ""), href: hrefForCode(String(o.locus_code)) ?? undefined }] : []), ...(o.basket_no ? [{ label: `Basket ${String(o.basket_no)}`, href: href.basket(String(o.basket_no), Number(o.basket_dup)) }] : []), { label: objectNo }]} />}
        title={`${String(o.object_name ?? "Object")} ${objectNo}`}
        actions={<EditButton entity="object" href={editHref("object", id)} />}
      >
        {o.material ? <Badge tone="blue">{String(o.material)}</Badge> : null}
        {o.period ? <Badge>{String(o.period)}</Badge> : null}
        <DupNotice dup={dup} copies={Number(o.copies)} what="Object" />
      </PageHeader>

      <Section title="Summary">
        <KV items={[
          ["Basket", o.basket_no ? <A href={href.basket(String(o.basket_no), Number(o.basket_dup))}>{String(o.basket_no)}</A> : <span className="text-amber-700">Basket not found</span>],
          ["Locus", o.locus_code ? <A href={hrefForCode(String(o.locus_code))}>{String(o.locus_code)}</A> : null],
          ["Locus phase", o.locus_phase as string],
          ["Pottery type", o.type_code ? <A href={href.type(String(o.type_code))}>{String(o.type_code)}{o.vessel_class ? ` (${String(o.vessel_class)})` : ""}</A> : null],
          ["Level", fmtNum(o.level) || (o.level_raw as string)],
          ["Storage", o.storage_location as string],
        ]} />
      </Section>

      <Photos entityType="object" id={id} />
      <RecordSections entity="object" row={o} ctx={ctx} />

      {joins.length > 0 && (
        <Section title="Joins with fragments from other baskets" aside={`${joins.length}`}>
          <Table rows={joins} rowKey={(j) => String(j.seq)} columns={[
            { label: "#", cell: (j) => String(j.seq), className: "w-8 text-muted-foreground" },
            { label: "Basket", cell: (j) => (j.basket_no ? <A href={href.basket(String(j.basket_no), Number(j.dup_no))}>{String(j.basket_no)}</A> : <span className="underline decoration-dotted" title="Not matched to a basket">{String(j.joined_basket_text ?? "")}</span>) },
            { label: "Locus of that basket", cell: (j) => <A href={hrefForCode(j.locus as string)}>{j.locus as string}</A> },
            { label: "Level / locus (as written)", cell: (j) => j.level_locus as string },
          ]} />
        </Section>
      )}

      <History entity="object" id={id} />
    </div>
  );
}
