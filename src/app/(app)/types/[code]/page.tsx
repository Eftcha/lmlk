import { Suspense } from "react";
import { EditButton, History, NotFound, Photos, RecordSections } from "@/components/record";
import { A, Badge, PageHeader, Section, Skeleton, Table } from "@/components/app-ui";
import { getType, objectsOfType } from "@/lib/data";
import { editHref, href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { Crumbs } from "@/components/crumbs";

export default function Page({ params }: PageProps<"/types/[code]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <TypeRecord params={params} />
    </Suspense>
  );
}

async function TypeRecord({ params }: { params: PageProps<"/types/[code]">["params"] }) {
  await requireUser();
  const code = decodeURIComponent((await params).code);
  const t = await getType(code);
  if (!t) return <NotFound what={`Type ${code}`} />;
  const id = String(t.id);
  const objects = await objectsOfType(id);
  return (
    <div className="space-y-4">
      <PageHeader kicker={<Crumbs items={[{ label: "Pottery types", href: "/types" }, { label: code }]} />} title={code} actions={<EditButton entity="pottery_type" href={editHref("pottery_type", id)} />}>
        {t.vessel_class ? <Badge tone="blue">{String(t.vessel_class)}</Badge> : null}
        {t.period ? <Badge>{String(t.period)}</Badge> : null}
      </PageHeader>
      <Photos entityType="pottery_type" id={id} />
      <RecordSections entity="pottery_type" row={t} ctx={{ season: null, area: null }} />
      <Section title="Objects of this type" aside={`${objects.length}`}>
        <Table rows={objects} rowKey={(o) => `${o.object_no}#${o.dup_no}`} empty="No objects linked to this type." columns={[
          { label: "Object", cell: (o) => <A href={href.object(String(o.object_no), Number(o.dup_no))}>{String(o.object_no)}</A> },
          { label: "Name", cell: (o) => o.object_name as string },
          { label: "Period", cell: (o) => o.period as string },
          { label: "Locus", cell: (o) => <A href={hrefForCode(o.locus as string)}>{o.locus as string}</A> },
        ]} />
      </Section>
      <History entity="pottery_type" id={id} />
    </div>
  );
}
