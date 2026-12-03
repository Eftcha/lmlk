import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintCard, PRINT_KINDS, type PrintKind } from "@/components/print-card";
import { PrintToolbar } from "@/components/print-toolbar";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Print card" };

type P = PageProps<"/print/[kind]/[id]">;

// /print/locus/<id> — one record as a printed card (the Print button on a record page).
export default function Page({ params, searchParams }: P) {
  return (
    <>
      <Suspense fallback={null}><PrintToolbar /></Suspense>
      <Suspense fallback={<p className="p-8 text-neutral-500">Preparing the card…</p>}>
        <Card params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Card({ params, searchParams }: Pick<P, "params" | "searchParams">) {
  await requireUser();
  const [{ kind, id }, sp] = await Promise.all([params, searchParams]);
  if (!PRINT_KINDS.includes(kind as PrintKind)) notFound();
  return <PrintCard kind={kind as PrintKind} id={id} images={sp.img !== "0"} />;
}
