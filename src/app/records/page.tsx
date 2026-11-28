import { Suspense } from "react";
import Link from "next/link";
import { exampleRecords, findRecord } from "@/lib/records";

// Temporary check page: look up a record and see the images imported from FileMaker.
export default function RecordsPage({ searchParams }: PageProps<"/records">) {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <p className="text-sm">
        <Link href="/" className="text-zinc-500 hover:underline">
          ← Home
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Find a record</h1>
      <Suspense fallback={<p className="mt-4 text-sm text-zinc-500">Loading…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/records">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const [rec, examples] = await Promise.all([q ? findRecord(q) : null, exampleRecords()]);
  return (
    <>
      <form className="mt-4 flex gap-2" action="/records">
        <input
          name="q"
          defaultValue={q}
          placeholder="AZK/12/W1/L100, 12/W1/F600, 43215/60 or a type code"
          className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
        />
        <button className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">Open</button>
      </form>

      {q && !rec && <p className="mt-6 text-sm text-red-600">No record found for “{q}”.</p>}

      {rec && (
        <section className="mt-6">
          <h2 className="text-xl font-semibold">{rec.title}</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {rec.details
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="capitalize text-zinc-500">{k}</dt>
                  <dd className="whitespace-pre-line">{v}</dd>
                </div>
              ))}
          </dl>

          <h3 className="mt-6 font-medium">
            Images ({rec.photos.filter((p) => p.file_status === "attached").length} attached
            {rec.photos.some((p) => p.file_status === "referenced") &&
              `, ${rec.photos.filter((p) => p.file_status === "referenced").length} photo names without a file yet`}
            )
          </h3>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {rec.photos.map((p) =>
              p.file_status === "attached" ? (
                <li key={p.id} className="overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800">
                  <a href={`/media/${p.id}/web`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- served from our own media route */}
                    <img src={`/media/${p.id}/thumb`} alt={p.original_name ?? ""} loading="lazy" className="aspect-square w-full bg-zinc-100 object-contain dark:bg-zinc-900" />
                  </a>
                  <div className="p-2 text-xs">
                    <div className="truncate" title={p.original_name ?? ""}>{p.original_name}</div>
                    <div className="text-zinc-500">
                      {p.kind} · {p.width_px}×{p.height_px} ·{" "}
                      <a className="underline" href={`/media/${p.id}/orig`} target="_blank" rel="noreferrer">
                        original
                      </a>
                    </div>
                  </div>
                </li>
              ) : (
                <li key={p.id} className="flex aspect-square flex-col items-center justify-center rounded-md border border-dashed border-zinc-300 p-2 text-center text-xs text-zinc-500 dark:border-zinc-700">
                  <span>No file yet</span>
                  <span className="mt-1 font-mono">{p.photo_ref}</span>
                </li>
              ),
            )}
          </ul>
        </section>
      )}

      {examples.length > 0 && (
        <section className="mt-10">
          <h2 className="text-sm font-medium text-zinc-500">Records with the most images</h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            {examples.map((e) => (
              <li key={e.label + e.query}>
                <Link className="rounded border border-zinc-200 px-2 py-1 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900" href={`/records?q=${encodeURIComponent(e.query)}`}>
                  {e.label} {e.query} <span className="text-zinc-500">({e.n})</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
