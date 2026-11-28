import { Suspense } from "react";
import Link from "next/link";
import type { RowDataPacket } from "mysql2/promise";
import { connection } from "next/server";
import { Boxes, Castle, Gem, Layers, type LucideIcon } from "lucide-react";
import { Section, Skeleton } from "@/components/app-ui";
import { SearchButton } from "@/components/command-menu";
import { requireUser } from "@/lib/auth";
import { db, dbStatus } from "@/lib/db";
import { detailHref } from "@/lib/urls";

const CARDS: [string, string, string, LucideIcon][] = [
  ["/loci", "Loci", "Loci", Layers],
  ["/features", "Features", "Features", Castle],
  ["/baskets", "Baskets", "Baskets", Boxes],
  ["/objects", "Objects", "Objects", Gem],
];

export default function Home() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const user = await requireUser();
  await connection();
  const [s, recent] = await Promise.all([dbStatus(), recentChanges()]);
  if (!s.ok) return <p className="text-sm text-destructive">Database not reachable: {s.error}</p>;
  const hour = Number(new Intl.DateTimeFormat("en", { hour: "numeric", hour12: false, timeZone: "Asia/Jerusalem" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border bg-[radial-gradient(ellipse_at_top_left,var(--accent),transparent_65%)] p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{greeting}, {user.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Tellbook · Tel Azekah excavation</p>
        <div className="mt-5 max-w-xl">
          <SearchButton className="h-11 bg-card text-base shadow-xs" />
          <p className="mt-2 text-xs text-muted-foreground">
            Try <span className="code">12/W1/L105</span>, <span className="code">L105</span>, <span className="code">50083</span>, <span className="code">50083/1</span> or a word like <em>lamp</em>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {CARDS.map(([to, label, key, Icon]) => (
          <Link key={to} href={to} className="group rounded-xl border bg-card p-4 shadow-xs transition-colors hover:border-ring">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              {label}
              <Icon className="size-4 text-primary transition-transform group-hover:scale-110" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">{(s.records[key] ?? 0).toLocaleString("en")}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Section title="Recent changes">
            {recent.length ? (
              <ul className="divide-y text-sm">
                {recent.map((r, i) => (
                  <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                    <span>
                      <Link href={r.href} className="code font-medium text-link hover:underline">{r.label}</Link>
                      <span className="text-muted-foreground"> · {r.what}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{r.who} · {r.when}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No changes yet. Edits and new records made in the app show up here.</p>
            )}
          </Section>
        </div>
        <Section title="Server">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">MySQL</dt><dd>{s.version}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Database updates</dt><dd>{s.migrations.length}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Images and photo slots</dt><dd className="tabular-nums">{(s.records["Photos and slots"] ?? 0).toLocaleString("en")}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Import review items</dt><dd className="tabular-nums">{(s.records["Import issues"] ?? 0).toLocaleString("en")}</dd></div>
          </dl>
        </Section>
      </div>
    </div>
  );
}

const TABLES: Record<string, [string, string]> = {
  locus: ["locus", "code"], feature: ["feature", "code"], basket: ["basket", "CONCAT('Basket ', basket_no)"],
  object: ["find_object", "object_no"], pottery_type: ["pottery_type", "type_code"], archaeobotany: ["archaeobotany_sample", "'Botany sample'"],
};

/** The last records changed in the app, newest first, one line per record. */
async function recentChanges() {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT c.entity_type, c.entity_id, MAX(c.server_time) t, MAX(c.field_name IS NULL AND c.new_value LIKE 'created:%') created,
            COUNT(*) n, SUBSTRING_INDEX(GROUP_CONCAT(u.display_name ORDER BY c.id DESC), ',', 1) who
       FROM change_log c LEFT JOIN app_user u ON u.id = c.user_id
      GROUP BY c.entity_type, c.entity_id ORDER BY t DESC LIMIT 8`);
  const out = [];
  for (const r of rows) {
    const t = TABLES[r.entity_type as string];
    if (!t) continue;
    const [[rec]] = await db().query<RowDataPacket[]>(`SELECT *, ${t[1]} AS label FROM ${t[0]} WHERE id = ?`, [r.entity_id]);
    if (!rec) continue;
    out.push({
      href: detailHref(r.entity_type, rec), label: String(rec.label),
      what: Number(r.created) ? "created" : `${r.n} change${Number(r.n) === 1 ? "" : "s"}`,
      who: r.who ?? "someone", when: String(r.t).slice(0, 16),
    });
  }
  return out;
}
