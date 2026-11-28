import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { dbStatus } from "@/lib/db";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12">
      <h1 className="text-2xl font-semibold">Tel Azekah Excavation Database</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Loci, baskets, features, objects and photos. This is the first build; the recording screens come next.
      </p>
      <p className="mt-4">
        <Link href="/records" className="text-sm underline">
          Find a record and see its images →
        </Link>
      </p>
      <section className="mt-8 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="font-medium">Server status</h2>
        <Suspense fallback={<p className="mt-2 text-sm text-zinc-500">Checking the database…</p>}>
          <DatabaseStatus />
        </Suspense>
      </section>
    </main>
  );
}

async function DatabaseStatus() {
  await connection();
  const s = await dbStatus();
  if (!s.ok) {
    return <p className="mt-2 text-sm text-red-600">Database not reachable: {s.error}</p>;
  }
  return (
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      <dt className="text-zinc-500">MySQL</dt>
      <dd>{s.version}</dd>
      <dt className="text-zinc-500">Tables</dt>
      <dd>{s.tables}</dd>
      <dt className="text-zinc-500">Migrations</dt>
      <dd>{s.migrations.length ? s.migrations.join(", ") : "none yet: run npm run db:migrate"}</dd>
      {Object.entries(s.records).map(([label, n]) => (
        <div key={label} className="contents">
          <dt className="text-zinc-500">{label}</dt>
          <dd className="tabular-nums">{n.toLocaleString("en")}</dd>
        </div>
      ))}
    </dl>
  );
}
