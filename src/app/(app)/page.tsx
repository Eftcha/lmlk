import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, CheckCircle2, Plus } from "lucide-react";
import { A, Section, Skeleton } from "@/components/app-ui";
import { AreaPicker } from "@/components/area-picker";
import { SearchButton } from "@/components/command-menu";
import { DayBars } from "@/components/day-bars";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { fmtDate, fmtNum } from "@/lib/format";
import { basketsPerDay, currentSeasonCode, latestFinds, needsAttention, openLoci, recentChanges, seasonAreas, seasonCounts } from "@/lib/overview";
import { str, type SP } from "@/lib/params";
import { can } from "@/lib/permissions";
import { detailHref, href } from "@/lib/urls";
import { cn } from "@/lib/utils";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

async function Overview({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  await connection();
  const sp = await searchParams;
  const season = await currentSeasonCode();
  const areas = await seasonAreas(season);
  const area = user.homeArea && areas.includes(user.homeArea) ? user.homeArea : user.homeArea ?? areas[0] ?? "A1";
  const mine = str(sp, "changes") === "mine";
  const [loci, counts, perDay, todo, finds, recent] = await Promise.all([
    openLoci(season, area), seasonCounts(season), basketsPerDay(season, area), needsAttention(season, area),
    latestFinds(season, area), recentChanges(mine ? user.id : undefined),
  ]);
  const canBasket = can(user.role, "create", "basket");
  const canLocus = can(user.role, "create", "locus");
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jerusalem" }).format(new Date());
  const hour = Number(new Intl.DateTimeFormat("en", { hour: "numeric", hour12: false, timeZone: "Asia/Jerusalem" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      {/* ---------------------------------------------------------------- header */}
      <div className="rounded-2xl border bg-[radial-gradient(ellipse_at_top_left,var(--accent),transparent_65%)] p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{today}</span>
          <span aria-hidden>·</span>
          <span>Season {season} ({2000 + season})</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{greeting}, {user.name.split(" ")[0]}</h1>
          <AreaPicker area={area} areas={areas.includes(area) ? areas : [area, ...areas]} />
        </div>
        <div className="mt-5 max-w-xl">
          <SearchButton className="h-11 bg-card text-base shadow-xs" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---------------------------------------------------------------- open loci */}
        <div className="space-y-6 lg:col-span-2">
          <Section
            title={`Open loci in ${area}`}
            aside={canLocus ? (
              <Link href={`/new/locus?season=${season}&area=${encodeURIComponent(area)}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shadow-xs")}>
                <Plus /> New locus
              </Link>
            ) : undefined}
          >
            {loci.length ? (
              <ul className="-mx-2 divide-y">
                {loci.map((l) => (
                  <li key={String(l.id)} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <A href={href.locus(Number(l.season_code), String(l.area_code), Number(l.locus_no))}>{String(l.code)}</A>
                      <div className="text-xs text-muted-foreground">
                        {[l.locus_type, l.square && `Sq. ${l.square}`, l.phase].filter(Boolean).join(" · ") || "No type yet"}
                      </div>
                    </div>
                    <div className="text-right text-xs text-muted-foreground tabular-nums">
                      <div><span className="font-medium text-foreground">{String(l.baskets)}</span> baskets{l.last_basket ? ` · last ${fmtDate(l.last_basket).slice(0, 5)}` : ""}</div>
                      {l.last_level != null && <div>level {fmtNum(l.last_level)}</div>}
                    </div>
                    {canBasket && (
                      <Link href={`/new/basket?locus=${String(l.id)}`} className={cn(buttonVariants({ size: "sm" }), "shrink-0")}>
                        <Plus /> Basket
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No open loci in {area} this season — every locus here has a closing date.</p>
            )}
          </Section>

          <Section title={`Baskets per day in ${area}`} aside="last 14 excavation days">
            <DayBars data={perDay} label={`Baskets per day in ${area}, season ${season}`} />
          </Section>

          {finds.length > 0 && (
            <Section title={`Latest finds in ${area}`} aside={<Link className="text-link hover:underline" href={`/objects?season=${season}&area=${encodeURIComponent(area)}`}>All objects</Link>}>
              <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
                {finds.map((o) => (
                  <li key={String(o.object_no) + o.dup_no} className="w-28 shrink-0">
                    <Link href={href.object(String(o.object_no), Number(o.dup_no))} className="group block">
                      {/* eslint-disable-next-line @next/next/no-img-element -- served by our own /media route */}
                      <img src={`/media/${String(o.thumb)}/thumb`} alt="" loading="lazy" className="aspect-square w-full rounded-lg bg-muted object-cover ring-1 ring-border transition-transform group-hover:scale-[1.03]" />
                      <div className="code mt-1.5 truncate text-xs font-medium text-link">{String(o.object_no)}</div>
                      <div className="truncate text-xs text-muted-foreground">{String(o.object_name ?? o.material ?? "")}</div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        {/* ---------------------------------------------------------------- right column */}
        <div className="space-y-6">
          <Section title={`Season ${season} so far`}>
            <dl className="grid grid-cols-2 gap-3">
              {([["Loci", counts.loci, "/loci"], ["Baskets", counts.baskets, "/baskets"], ["Objects", counts.objects, "/objects"], ["Photos", counts.photos, null]] as const).map(([label, c, to]) => {
                const inner = (
                  <>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 text-2xl font-semibold tabular-nums">{c.total.toLocaleString("en")}</dd>
                    <dd className="text-xs text-muted-foreground tabular-nums">{area}: {(c.byArea[area] ?? 0).toLocaleString("en")}</dd>
                  </>
                );
                return to ? (
                  <Link key={label} href={`${to}?season=${season}`} className="rounded-lg border p-3 transition-colors hover:border-ring">{inner}</Link>
                ) : (
                  <div key={label} className="rounded-lg border p-3">{inner}</div>
                );
              })}
            </dl>
          </Section>

          <Section title={`Needs attention in ${area}`}>
            <ul className="space-y-1 text-sm">
              {todo.map((t) => {
                const body = (
                  <>
                    {t.n > 0 ? <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-label="To check" />
                      : <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Nothing to check" />}
                    <span className="flex-1">{t.label}</span>
                    <span className={cn("tabular-nums", t.n ? "font-semibold" : "text-muted-foreground")}>{t.n.toLocaleString("en")}</span>
                  </>
                );
                return (
                  <li key={t.label}>
                    {t.href && t.n > 0 ? (
                      <Link href={t.href} className="-mx-2 flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent/60">{body}</Link>
                    ) : (
                      <div className="-mx-2 flex items-center gap-2 px-2 py-1.5">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section
            title="Recent changes"
            aside={
              <span className="inline-flex rounded-md border p-0.5 text-xs">
                <Link href="/" scroll={false} className={cn("rounded px-2 py-0.5", !mine && "bg-accent font-medium text-accent-foreground")}>Everyone</Link>
                <Link href="/?changes=mine" scroll={false} className={cn("rounded px-2 py-0.5", mine && "bg-accent font-medium text-accent-foreground")}>Mine</Link>
              </span>
            }
          >
            {recent.length ? (
              <ul className="divide-y text-sm">
                {recent.map((r, i) => (
                  <li key={i} className="py-2">
                    <A preview href={detailHref(r.type, r.row)}>{String(r.row.label)}</A>
                    <div className="text-xs text-muted-foreground">{r.what} · {r.who} · {r.when}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{mine ? "You haven't changed anything yet." : "No changes yet. Edits and new records show up here."}</p>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
