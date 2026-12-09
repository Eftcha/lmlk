import { Suspense } from "react";
import { A, Badge, KV, Section, Skeleton } from "@/components/app-ui";
import { EditButton, History, ImagesPanel, NotFound, RecordSections } from "@/components/record";
import { RecordShell } from "@/components/record-shell";
import { requireUser } from "@/lib/auth";
import { getBotany, photosFor } from "@/lib/data";
import { isUuid } from "@/lib/ids";
import { can } from "@/lib/permissions";
import { AddPhotos } from "@/components/photo-upload";
import { editHref, href, hrefForCode } from "@/lib/urls";

export default function Page({ params }: PageProps<"/botany/[id]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Sample params={params} />
    </Suspense>
  );
}

async function Sample({ params }: { params: PageProps<"/botany/[id]">["params"] }) {
  const user = await requireUser();
  const { id } = await params;
  const a = isUuid(id) ? await getBotany(id) : null;
  if (!a) return <NotFound what="Archaeobotany sample" />;
  let snap: Record<string, string> = {};
  try {
    snap = typeof a.recorded_snapshot === "string" ? JSON.parse(a.recorded_snapshot) : ((a.recorded_snapshot as Record<string, string>) ?? {});
  } catch { /* not JSON */ }
  const now: Record<string, unknown> = { phase: a.phase, period: a.period, context: a.locus_type };
  const changed = (k: string) => snap[k] && (snap[k] ?? "") !== String(now[k] ?? "");
  const photos = await photosFor("archaeobotany", id);
  const attached = photos.filter((ph) => ph.file_status === "attached").length;

  return (
    <RecordShell
      entity="archaeobotany" id={id} version={Number(a.row_version)}
      crumbs={[{ label: "Archaeobotany", href: "/botany" }, { label: `Basket ${String(a.basket_no)}` }]}
      title={`Sample · basket ${String(a.basket_no)}`}
      badges={<>
        {a.sample_type ? <Badge tone="primary">{String(a.sample_type)}</Badge> : null}
        {Number(a.c14_relevant) ? <Badge tone="green">C14 relevant</Badge> : null}
      </>}
      actions={<>{can(user, "edit", "archaeobotany", (a.area_code as string | null) ?? null) && <AddPhotos entity="archaeobotany" id={id} compact />}<EditButton entity="archaeobotany" href={editHref("archaeobotany", id)} area={(a.area_code as string | null) ?? null} /></>}
      facts={[
        ["Basket", <A key="b" preview href={href.basket(String(a.basket_no), Number(a.basket_dup))}>{String(a.basket_no)}</A>],
        ["Locus", a.locus_code ? <A preview href={hrefForCode(String(a.locus_code))}>{String(a.locus_code)}</A> : null],
        ["Square", a.square as string],
        ["Phase (now)", a.phase as string],
        ["Period (now)", a.period as string],
        ["Context (now)", a.locus_type as string],
      ]}
      photos={photos}
      tabs={[
        {
          key: "details", label: "Details", content: (
            <>
              {Object.keys(snap).length > 0 && (
                <Section title="As recorded at sampling (FileMaker copy)">
                  <KV items={Object.entries(snap).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), <span key={k} className={changed(k) ? "text-amber-700 dark:text-amber-400" : ""}>{v}{changed(k) ? " (changed since)" : ""}</span>])} />
                </Section>
              )}
              <RecordSections entity="archaeobotany" row={a} ctx={{ season: (a.season_code as number) ?? null, area: (a.area_code as string) ?? null }} editable={can(user, "edit", "archaeobotany", (a.area_code as string | null) ?? null)} />
            </>
          ),
        },
        { key: "images", label: "Images", count: attached, keep: can(user, "edit", "archaeobotany", (a.area_code as string | null) ?? null), content: <ImagesPanel photos={photos} entity="archaeobotany" id={id} editable={can(user, "edit", "archaeobotany", (a.area_code as string | null) ?? null)} /> },
        { key: "history", label: "History", content: <Section title="Change history"><History entity="archaeobotany" id={id} /></Section> },
      ]}
    />
  );
}
