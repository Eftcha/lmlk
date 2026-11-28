import { Suspense } from "react";
import type { RowDataPacket } from "mysql2/promise";
import Link from "next/link";
import { connection } from "next/server";
import { createBasket, createFeature, createLocus, createObject, createSample, createType } from "@/app/create-actions";
import { CreateForm, type CreateField } from "@/components/create-form";
import { NotFound } from "@/components/record";
import { A, PageHeader, Skeleton, btn } from "@/components/ui";
import { seasonsAndAreas, suggestions } from "@/lib/data";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { fmtNum } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { currentSeason, nextBasketNo, nextLocusOrFeatureNo, nextSerial, OBJECT_SERIES, todayIsrael, usedSerials } from "@/lib/numbering";
import { str, type SP } from "@/lib/params";
import { href } from "@/lib/urls";

export default function Page({ params, searchParams }: PageProps<"/new/[kind]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <New params={params} searchParams={searchParams} />
    </Suspense>
  );
}

type Row = RowDataPacket & Record<string, unknown>;
const one = async (sql: string, args: unknown[]) => ((await db().query<Row[]>(sql, args))[0][0] as Row | undefined);
const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }));

async function New({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<SP> }) {
  const [{ kind }, sp] = await Promise.all([params, searchParams]);
  await connection(); // today's date and the suggested numbers are per request
  const user = await requireUser();
  const entity = ({ locus: "locus", feature: "feature", basket: "basket", object: "object", sample: "archaeobotany", type: "pottery_type" } as const)[kind as "locus"];
  if (!entity) return <NotFound what="Page" />;
  if (!can(user.role, "create", entity)) {
    return <p className="text-sm text-zinc-500">Your role ({user.role}) cannot create this kind of record. Ask an admin if you need to.</p>;
  }
  const today = todayIsrael();

  // ---------------------------------------------------------------- locus / feature
  if (kind === "locus" || kind === "feature") {
    const isLocus = kind === "locus";
    const locusId = !isLocus ? str(sp, "locus") : undefined;
    const fromLocus = locusId && isUuid(locusId) ? await one("SELECT id, code, season_code, area_code, locus_no, square FROM locus WHERE id = ?", [locusId]) : undefined;
    const fromLocusHref = fromLocus ? href.locus(Number(fromLocus.season_code), String(fromLocus.area_code), Number(fromLocus.locus_no)) : null;
    const cur = await currentSeason();
    const season = Number(str(sp, "season") ?? fromLocus?.season_code ?? cur);
    const area = (str(sp, "area") ?? (fromLocus?.area_code as string) ?? "").toUpperCase();
    const [{ seasons, areas }, sug, next] = await Promise.all([
      seasonsAndAreas(),
      suggestions(isLocus ? "locus" : "feature", [isLocus ? "locus_type" : "feature_type"]),
      area ? nextLocusOrFeatureNo(kind, season, area) : Promise.resolve(null),
    ]);
    const seasonOptions = [...new Set([String(cur + 1), ...seasons])].sort((a, b) => Number(b) - Number(a));
    const noField = isLocus ? "locus_no" : "feature_no";
    const fields: CreateField[] = [
      { name: "season", label: "Season", kind: "select", required: true, options: seasonOptions.map((x) => ({ value: x, label: `${x} (${2000 + Number(x)})${Number(x) === cur + 1 ? " — new season" : ""}` })) },
      { name: "area", label: "Area", kind: "text", required: true, list: areas, help: "A new area code is added automatically." },
      { name: noField, label: isLocus ? "Locus number (1–499)" : "Feature number (500–999)", kind: "number", required: true,
        help: next?.lastUsed ? `Suggested: next after ${isLocus ? "L" : "F"}${next.lastUsed.no} (last used in ${area}, season ${next.lastUsed.season}).` : "No earlier number in this area; suggested start." },
      { name: "square", label: "Square", kind: "text" },
      { name: isLocus ? "locus_type" : "feature_type", label: "Type", kind: "text", list: sug[isLocus ? "locus_type" : "feature_type"] },
      { name: isLocus ? "date_open" : "open_date", label: isLocus ? "Date open" : "Open date", kind: "date" },
      ...(isLocus ? [{ name: "opening_level", label: "Opening level", kind: "number" } as CreateField] : []),
      ...(fromLocus ? [{ name: "dug_as_locus_id", label: "", kind: "hidden" } as CreateField] : []),
      { name: "description", label: "Description", kind: "textarea" },
    ];
    return (
      <div className="max-w-3xl space-y-4">
        <PageHeader kicker={<Link href={isLocus ? "/loci" : "/features"} className="hover:underline">{isLocus ? "Loci" : "Features"}</Link>} title={isLocus ? "New locus" : "New feature"}>
          {fromLocus ? <span className="text-zinc-500">Dug as locus <A href={fromLocusHref}>{String(fromLocus.code)}</A></span> : null}
        </PageHeader>
        <form className="flex flex-wrap items-end gap-2 text-sm" action={`/new/${kind}`}>
          {fromLocus ? <input type="hidden" name="locus" value={String(fromLocus.id)} /> : null}
          <label className="flex flex-col gap-1 text-xs text-zinc-500">Season
            <select name="season" defaultValue={String(season)} className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950">
              {seasonOptions.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-zinc-500">Area
            <select name="area" defaultValue={area} className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950">
              <option value="">Choose…</option>
              {areas.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <button className={btn}>Suggest number</button>
          <span className="text-xs text-zinc-500">Pick season and area to get the next free number.</span>
        </form>
        <CreateForm
          action={isLocus ? createLocus : createFeature}
          fields={fields}
          initial={{ season: String(season), area, [noField]: next?.suggested ? String(next.suggested) : "", square: (fromLocus?.square as string) ?? "",
            [isLocus ? "date_open" : "open_date"]: today, dug_as_locus_id: fromLocus ? String(fromLocus.id) : "" }}
          submitLabel={isLocus ? "Create locus" : "Create feature"}
          cancelHref={fromLocusHref ?? (isLocus ? "/loci" : "/features")}
        />
      </div>
    );
  }

  // ---------------------------------------------------------------- basket (from locus, or sub-basket)
  if (kind === "basket") {
    const parentId = str(sp, "parent"), locusId = str(sp, "locus");
    const parent = parentId && isUuid(parentId)
      ? await one(`SELECT b.*, l.code locus_code, l.season_code ls, l.area_code la, l.locus_no FROM basket b LEFT JOIN locus l ON l.id = b.locus_id WHERE b.id = ?`, [parentId])
      : undefined;
    const locus = !parent && locusId && isUuid(locusId) ? await one("SELECT * FROM locus WHERE id = ?", [locusId]) : undefined;
    if (!parent && !locus) return <NotFound what="Locus or parent basket" />;
    if (parent?.parent_basket_id) {
      return <p className="text-sm">Basket {String(parent.basket_no)} is itself a sub-basket; add the sub-basket to its parent instead.</p>;
    }
    const season = (parent?.season_code ?? locus?.season_code) as number | null;
    const area = (parent?.area_code ?? locus?.area_code) as string | null;
    const [next, sug] = await Promise.all([nextBasketNo(season, area), suggestions("basket", ["content"])]);
    const locusCode = String(parent?.locus_code ?? locus?.code ?? "");
    const backHref = parent ? href.basket(String(parent.basket_no), Number(parent.dup_no))
      : href.locus(Number(locus!.season_code), String(locus!.area_code), Number(locus!.locus_no));
    const fields: CreateField[] = [
      { name: parent ? "parent_id" : "locus_id", label: "", kind: "hidden" },
      { name: "basket_no", label: "Basket number", kind: "number", required: true,
        help: next.lastUsed ? `Suggested: next free after ${next.lastUsed}, the highest in area ${area}'s block.` : "Type the number from the area's block." },
      { name: "basket_date", label: "Date", kind: "date" },
      { name: "content", label: "Content", kind: "text", list: sug.content },
      { name: "square", label: "Square", kind: "text" },
      { name: "from_level", label: "From level", kind: "number", help: parent ? "Copied from the parent basket." : undefined },
      { name: "to_level", label: "Level", kind: "number", help: parent ? "Copied from the parent basket." : undefined },
      { name: "comment", label: "Comment", kind: "textarea" },
    ];
    return (
      <div className="max-w-3xl space-y-4">
        <PageHeader kicker={<Link href={backHref} className="hover:underline">← {parent ? `Basket ${String(parent.basket_no)}` : locusCode}</Link>}
          title={parent ? `New sub-basket of ${String(parent.basket_no)}` : `New basket in ${locusCode}`}>
          <span className="text-zinc-500">Locus {locusCode} · season {String(season)} · area {String(area)}</span>
        </PageHeader>
        <CreateForm action={createBasket} fields={fields} submitLabel={parent ? "Create sub-basket" : "Create basket"} cancelHref={backHref}
          initial={{ parent_id: parent ? String(parent.id) : "", locus_id: locus ? String(locus.id) : "", basket_no: next.suggested ?? "",
            basket_date: today, content: "", square: String(parent?.square ?? locus?.square ?? ""),
            from_level: parent ? fmtNum(parent.from_level) : "", to_level: parent ? fmtNum(parent.to_level) : "" }} />
      </div>
    );
  }

  // ---------------------------------------------------------------- object / sample (from a basket)
  if (kind === "object" || kind === "sample") {
    const basketId = str(sp, "basket");
    const b = basketId && isUuid(basketId) ? await one("SELECT b.*, l.code locus_code FROM basket b LEFT JOIN locus l ON l.id = b.locus_id WHERE b.id = ?", [basketId]) : undefined;
    if (!b) return <NotFound what="Basket" />;
    const backHref = href.basket(String(b.basket_no), Number(b.dup_no));
    const header = (
      <PageHeader kicker={<Link href={backHref} className="hover:underline">← Basket {String(b.basket_no)}</Link>}
        title={kind === "object" ? `New object from basket ${String(b.basket_no)}` : `New archaeobotany sample from basket ${String(b.basket_no)}`}>
        <span className="text-zinc-500">{String(b.locus_code ?? "no locus")} · {String(b.content ?? "")}</span>
      </PageHeader>
    );
    if (kind === "object") {
      const [used, sug] = await Promise.all([usedSerials(String(b.id)), suggestions("find_object", ["object_name", "material"])]);
      const series = OBJECT_SERIES[0];
      return (
        <div className="max-w-3xl space-y-4">
          {header}
          <CreateForm action={createObject} cancelHref={backHref} submitLabel="Create object" serials={{ used, series: OBJECT_SERIES }}
            fields={[
              { name: "basket_id", label: "", kind: "hidden" },
              { name: "series", label: "Material group", kind: "select", options: OBJECT_SERIES.map((s) => ({ value: s.key, label: `${s.label} (${s.from}–${s.to})` })) },
              { name: "serial_no", label: "Serial number", kind: "number", required: true,
                help: used.length ? `Already used in this basket: ${used.sort((x, y) => x - y).join(", ")}` : "First object of this basket." },
              { name: "object_name", label: "Object", kind: "text", list: sug.object_name },
              { name: "material", label: "Material", kind: "text", list: sug.material },
              { name: "description", label: "Description", kind: "textarea" },
            ]}
            initial={{ basket_id: String(b.id), series: series.key, serial_no: String(nextSerial(used, series) ?? "") }} />
        </div>
      );
    }
    const sug = await suggestions("archaeobotany_sample", ["sample_type"]);
    return (
      <div className="max-w-3xl space-y-4">
        {header}
        <CreateForm action={createSample} cancelHref={backHref} submitLabel="Create sample"
          fields={[
            { name: "basket_id", label: "", kind: "hidden" },
            { name: "sample_type", label: "Type", kind: "select", options: opts(["", ...new Set(["Seed", "Pit", "Wood", "Other", ...sug.sample_type])]) },
            { name: "c14_relevant", label: "C14 relevant", kind: "select", options: [{ value: "", label: "—" }, { value: "1", label: "Yes" }, { value: "0", label: "No" }] },
            { name: "description", label: "Description", kind: "textarea" },
          ]}
          initial={{ basket_id: String(b.id) }} />
      </div>
    );
  }

  // ---------------------------------------------------------------- pottery type
  if (kind === "type") {
    const sug = await suggestions("pottery_type", ["vessel_class", "period"]);
    return (
      <div className="max-w-3xl space-y-4">
        <PageHeader kicker={<Link href="/types" className="hover:underline">Pottery types</Link>} title="New pottery type" />
        <CreateForm action={createType} cancelHref="/types" submitLabel="Create type" initial={{}}
          fields={[
            { name: "type_code", label: "Type code", kind: "text", required: true, help: "For example BL101a" },
            { name: "vessel_class", label: "Class", kind: "text", list: sug.vessel_class },
            { name: "period", label: "Period", kind: "text", list: sug.period },
            { name: "description", label: "Description", kind: "textarea" },
          ]} />
      </div>
    );
  }
  return <NotFound what="Page" />;
}
