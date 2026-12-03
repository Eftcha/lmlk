import { Suspense } from "react";
import { A, Badge, Section, Skeleton, sortText, Table } from "@/components/app-ui";
import { EditButton, History, ImagesPanel, NotFound, RecordSections } from "@/components/record";
import { RecordShell } from "@/components/record-shell";
import { requireUser } from "@/lib/auth";
import { getType, objectsOfType, photosFor } from "@/lib/data";
import { can } from "@/lib/permissions";
import { AddPhotos } from "@/components/photo-upload";
import { editHref, href, hrefForCode } from "@/lib/urls";

export default function Page({ params }: PageProps<"/types/[code]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <TypeRecord params={params} />
    </Suspense>
  );
}

async function TypeRecord({ params }: { params: PageProps<"/types/[code]">["params"] }) {
  const user = await requireUser();
  const code = decodeURIComponent((await params).code);
  const t = await getType(code);
  if (!t) return <NotFound what={`Type ${code}`} />;
  const id = String(t.id);
  const [objects, photos] = await Promise.all([objectsOfType(id), photosFor("pottery_type", id)]);
  const attached = photos.filter((ph) => ph.file_status === "attached").length;
  return (
    <RecordShell
      entity="pottery_type" id={id} version={Number(t.row_version)}
      crumbs={[{ label: "Pottery types", href: "/types" }, { label: code }]}
      title={code}
      badges={<>
        {t.vessel_class ? <Badge tone="primary">{String(t.vessel_class)}</Badge> : null}
        {t.period ? <Badge>{String(t.period)}</Badge> : null}
      </>}
      actions={<>{can(user.role, "edit", "pottery_type") && <AddPhotos entity="pottery_type" id={id} compact />}<EditButton entity="pottery_type" href={editHref("pottery_type", id)} /></>}
      facts={[["Class", t.vessel_class as string], ["General type", t.general_type as string], ["Period", t.period as string], ["Objects", objects.length]]}
      photos={photos}
      tabs={[
        { key: "details", label: "Details", content: <RecordSections entity="pottery_type" row={t} ctx={{ season: null, area: null }} editable={can(user.role, "edit", "pottery_type")} /> },
        {
          key: "objects", label: "Objects", count: objects.length, content: (
            <Section title="Objects of this type">
              <Table rows={objects} rowKey={(o) => `${o.object_no}#${o.dup_no}`} empty="No objects linked to this type." columns={[
                { label: "Object no.", sortValue: (o) => sortText(o.object_no), cell: (o) => <A href={href.object(String(o.object_no), Number(o.dup_no))}>{String(o.object_no)}</A> },
                { label: "Object", sortValue: (o) => sortText(o.object_name), cell: (o) => o.object_name as string },
                { label: "Period", sortValue: (o) => sortText(o.period), cell: (o) => o.period as string },
                { label: "Locus", sortValue: (o) => sortText(o.locus), cell: (o) => <A preview href={hrefForCode(o.locus as string)}>{o.locus as string}</A> },
              ]} />
            </Section>
          ),
        },
        { key: "images", label: "Images", count: attached, keep: can(user.role, "edit", "pottery_type"), content: <ImagesPanel photos={photos} entity="pottery_type" id={id} editable={can(user.role, "edit", "pottery_type")} /> },
        { key: "history", label: "History", content: <Section title="Change history"><History entity="pottery_type" id={id} /></Section> },
      ]}
    />
  );
}
