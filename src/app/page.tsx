import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Section, Skeleton } from "@/components/ui";
import { dbStatus } from "@/lib/db";
import { requireUser } from "@/lib/auth";

const CARDS = [
  ["/loci", "Loci", "Loci"],
  ["/features", "Features", "Features"],
  ["/baskets", "Baskets", "Baskets"],
  ["/objects", "Objects", "Objects"],
] as const;

export default function Home() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tel Azekah Excavation Database</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Open a list, or type a code in the “Go to” box: <span className="font-mono">12/W1/L100</span>, <span className="font-mono">24/S1/F706</span>,{" "}
          <span className="font-mono">50083</span>, <span className="font-mono">50083/1</span>.
        </p>
      </div>
      <Suspense fallback={<Skeleton />}>
        <Overview />
      </Suspense>
    </div>
  );
}

async function Overview() {
  await requireUser();
  await connection();
  const s = await dbStatus();
  if (!s.ok) return <p className="text-sm text-red-600">Database not reachable: {s.error}</p>;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {CARDS.map(([to, label, key]) => (
          <Link key={to} href={to} className="rounded-lg border border-zinc-200 bg-white p-4 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600">
            <div className="text-sm text-zinc-500">{label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{(s.records[key] ?? 0).toLocaleString("en")}</div>
          </Link>
        ))}
      </div>
      <Section title="Server">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-zinc-500">MySQL</dt>
          <dd>{s.version}</dd>
          <dt className="text-zinc-500">Database updates</dt>
          <dd>{s.migrations.join(", ") || "none yet: run npm run db:migrate"}</dd>
          <dt className="text-zinc-500">Images and photo slots</dt>
          <dd>{(s.records["Photos and slots"] ?? 0).toLocaleString("en")}</dd>
          <dt className="text-zinc-500">Import review items</dt>
          <dd>{(s.records["Import issues"] ?? 0).toLocaleString("en")}</dd>
        </dl>
      </Section>
    </>
  );
}
