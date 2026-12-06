import { Suspense, type ReactNode } from "react";
import { Crumbs, type Crumb } from "@/components/crumbs";
import { Gallery } from "@/components/gallery";
import { RecentTracker } from "@/components/recent";
import { RecordEditProvider } from "@/components/record-edit";
import { RecordTabs, type TabDef } from "@/components/record-tabs";
import type { PhotoItem } from "@/components/app-ui";
import type { EntityKey } from "@/lib/entities";

export type RecordTab = TabDef & { content: ReactNode; /** Shown even when empty (Images: for those who may add some). */ keep?: boolean };

/**
 * Layout of every record page: a header that stays in view (breadcrumbs, code, badges, actions),
 * tabs on the left, and a side column with the summary and the first images.
 */
export function RecordShell({ entity, id, version, crumbs, title, badges, actions, facts, photos, tabs, pager, asideExtra }: {
  entity: EntityKey; id: string; version: number;
  crumbs: Crumb[]; title: ReactNode; badges?: ReactNode; actions?: ReactNode;
  /** Previous / next record of the list it belongs to (RecordPager). */
  pager?: ReactNode;
  /** Boxes under the summary in the side column (e.g. a basket's objects). */
  asideExtra?: ReactNode;
  facts: [string, ReactNode][]; photos: PhotoItem[]; tabs: RecordTab[];
}) {
  const shownFacts = facts.filter(([, v]) => v !== null && v !== undefined && v !== "");
  // No images: no Images tab, unless this user may add some.
  const shownTabs = photos.length ? tabs : tabs.filter((t) => t.key !== "images" || t.keep);
  // The first crumb is the whole list (/loci, /baskets …): "All loci", so it is not taken for the filtered list
  // the record was opened from (the pager's "Filtered loci list").
  const shownCrumbs = crumbs.map((c, i) => (i === 0 && c.href && !c.href.includes("?") ? { ...c, label: `All ${c.label.toLowerCase()}` } : c));
  return (
    <RecordEditProvider entity={entity} id={id} version={version}>
      <Suspense fallback={null}><RecentTracker kind={entity} label={typeof title === "string" ? title : undefined} /></Suspense>
      <div className="space-y-5">
        <header className="z-10 -mx-4 border-b bg-background/90 px-4 pb-3 backdrop-blur sm:-mx-6 sm:px-6 lg:sticky lg:top-0 lg:-mt-6 lg:pt-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Crumbs items={shownCrumbs} />
            {pager}
          </div>
          <div className="mt-1.5 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="code text-2xl font-semibold tracking-tight">{title}</h1>
              {badges && <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">{badges}</div>}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
          </div>
        </header>

        <RecordTabs tabs={shownTabs.map(({ key, label, count, wide }) => ({ key, label, count, wide }))} panels={Object.fromEntries(shownTabs.map((t) => [t.key, t.content]))} aside={
          <aside className="space-y-4 lg:sticky lg:top-36">
            {shownFacts.length > 0 && (
              <section className="rounded-xl border bg-card p-4 shadow-xs">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Summary</h2>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm lg:grid-cols-1 lg:gap-y-2.5">
                  {shownFacts.map(([k, v]) => (
                    <div key={k} className="lg:flex lg:items-baseline lg:justify-between lg:gap-3">
                      <dt className="text-xs text-muted-foreground">{k}</dt>
                      <dd className="tabular-nums lg:text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {asideExtra}
            {photos.length > 0 && (
              <section className="hidden rounded-xl border bg-card p-4 shadow-xs lg:block">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Images</h2>
                <Gallery photos={photos} max={4} moreHref="#images" record={{ entity, id }} />
              </section>
            )}
          </aside>
        } />
      </div>
    </RecordEditProvider>
  );
}
