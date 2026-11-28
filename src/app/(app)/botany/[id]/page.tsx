import { Suspense } from "react";
import { EditButton, History, NotFound, Photos, RecordSections } from "@/components/record";
import { A, Badge, KV, PageHeader, Section, Skeleton } from "@/components/app-ui";
import { getBotany } from "@/lib/data";
import { isUuid } from "@/lib/ids";
import { editHref, href, hrefForCode } from "@/lib/urls";
import { requireUser } from "@/lib/auth";
import { Crumbs } from "@/components/crumbs";

export default function Page({ params }: PageProps<"/botany/[id]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Sample params={params} />
    </Suspense>
  );
}

async function Sample({ params }: { params: PageProps<"/botany/[id]">["params"] }) {
  await requireUser();
  const { id } = await params;
  const a = isUuid(id) ? await getBotany(id) : null;
  if (!a) return <NotFound what="Archaeobotany sample" />;
  let snap: Record<string, string> = {};
  try {
    snap = typeof a.recorded_snapshot === "string" ? JSON.parse(a.recorded_snapshot) : ((a.recorded_snapshot as Record<string, string>) ?? {});
  } catch { /* not JSON */ }
  const now: Record<string, unknown> = { phase: a.phase, period: a.period, context: a.locus_type };
  const changed = (k: string) => snap[k] && (snap[k] ?? "") !== String(now[k] ?? "");

  return (
    <div className="space-y-4">
      <PageHeader kicker={<Crumbs items={[{ label: "Archaeobotany", href: "/botany" }, { label: `Basket ${String(a.basket_no)}` }]} />} title={`Sample from basket ${String(a.basket_no)}`}
        actions={<EditButton entity="archaeobotany" href={editHref("archaeobotany", id)} />}>
        {a.sample_type ? <Badge tone="blue">{String(a.sample_type)}</Badge> : null}
        {Number(a.c14_relevant) ? <Badge tone="green">C14 relevant</Badge> : null}
      </PageHeader>

      <Section title="Context now (from the basket and its locus)">
        <KV items={[
          ["Basket", <A key="b" href={href.basket(String(a.basket_no), Number(a.basket_dup))}>{String(a.basket_no)}</A>],
          ["Locus", a.locus_code ? <A href={hrefForCode(String(a.locus_code))}>{String(a.locus_code)}</A> : null],
          ["Square", a.square as string],
          ["Phase", a.phase as string],
          ["Period", a.period as string],
          ["Context (locus type)", a.locus_type as string],
        ]} />
      </Section>

      {Object.keys(snap).length > 0 && (
        <Section title="As recorded at sampling (FileMaker copy)">
          <KV items={Object.entries(snap).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), <span key={k} className={changed(k) ? "text-amber-700 dark:text-amber-400" : ""}>{v}{changed(k) ? " (changed since)" : ""}</span>])} />
        </Section>
      )}

      <Photos entityType="archaeobotany" id={id} />
      <RecordSections entity="archaeobotany" row={a} ctx={{ season: (a.season_code as number) ?? null, area: (a.area_code as string) ?? null }} />
      <History entity="archaeobotany" id={id} />
    </div>
  );
}
