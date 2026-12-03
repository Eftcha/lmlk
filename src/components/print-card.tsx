import { Fragment, type ReactNode } from "react";
import { formatValue } from "@/components/app-ui";
import {
  basketLevelsOf, basketsOfLocus, elevationsOf, featuresDugAs, joinsOf, objectsOfBasket, objectsOfLocus, photosFor,
  readingsOf, recordById, relationsFor, RELATION_LABEL, subBaskets,
} from "@/lib/data";
import { ENTITIES, sections, type EntityKey } from "@/lib/entities";
import { fmtDate, fmtNum, fmtStatus } from "@/lib/format";

// A record as a printed card (A4): identification, every field that has a value (as on the record page), and the
// related records a paper card needs — baskets of a locus, levels and pottery reading of a basket, and so on.
// Plain black-on-white whatever the screen theme, so it prints the same for everyone.

export type PrintKind = "locus" | "feature" | "basket" | "object";
export const PRINT_KINDS: PrintKind[] = ["locus", "feature", "basket", "object"];
type Row = Record<string, unknown>;

const KIND_LABEL: Record<PrintKind, string> = { locus: "Locus", feature: "Feature", basket: "Basket", object: "Object" };
const txt = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const shortCode = (v: unknown) => txt(v).replace(/^AZK\//, "");

export async function PrintCard({ kind, id, images = true }: { kind: PrintKind; id: string; images?: boolean }) {
  const row = await recordById[kind](id);
  if (!row) return <p className="py-8 text-neutral-500">Record not found.</p>;
  const photos = images ? (await photosFor(kind, id)).filter((p) => p.file_status === "attached" && p.kind !== "other").slice(0, 2) : [];
  const body = await (kind === "locus" ? locusParts(row, id) : kind === "feature" ? featureParts(row, id) : kind === "basket" ? basketParts(row, id) : objectParts(row, id));

  return (
    <article className="print-card mx-auto max-w-[190mm] text-[10.5pt] leading-snug">
      <header className="flex items-end justify-between gap-4 border-b-2 border-neutral-900 pb-1.5">
        <div>
          <div className="text-[8.5pt] uppercase tracking-wider text-neutral-500">Tel Azekah · {KIND_LABEL[kind]}</div>
          <h1 className="text-[18pt] font-semibold leading-tight">{body.title}</h1>
        </div>
        <div className="text-right text-[9.5pt] text-neutral-700">{body.subtitle}</div>
      </header>

      <Facts items={body.facts} />
      <Fields entity={kind as EntityKey} row={row} />
      {body.parts}

      {photos.length > 0 && (
        <section className="mt-3 grid grid-cols-2 gap-3 break-inside-avoid">
          {photos.map((p) => (
            <figure key={p.id} className="m-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- printed as is, no resizing service */}
              <img src={`/media/${p.id}/web`} alt={p.original_name ?? ""} className="h-[60mm] w-full border border-neutral-300 object-contain" />
              <figcaption className="mt-0.5 text-[8pt] text-neutral-500">{[p.caption, p.photo_ref ?? p.original_name].filter(Boolean).join(" — ")}</figcaption>
            </figure>
          ))}
        </section>
      )}

      <footer className="mt-4 flex justify-between border-t border-neutral-300 pt-1 text-[8pt] text-neutral-500">
        <span>Tellbook</span>
        <span>Printed {fmtDate(new Date().toISOString())}</span>
      </footer>
    </article>
  );
}

type Parts = { title: string; subtitle: ReactNode; facts: [string, string][]; parts: ReactNode };

// ------------------------------------------------------------------ per record type

async function locusParts(l: Row, id: string): Promise<Parts> {
  const [baskets, objects, features, rel] = await Promise.all([basketsOfLocus(id), objectsOfLocus(id), featuresDugAs(id), relationsFor("locus", id)]);
  return {
    title: shortCode(l.code),
    subtitle: [l.locus_type, l.phase && `Phase ${l.phase}`, l.period, fmtStatus(l.status)].filter(Boolean).map(txt).join(" · "),
    facts: [
      ["Season", txt(l.season_code)], ["Area", txt(l.area_code)], ["Locus no.", txt(l.locus_no)],
      ["Final locus", l.final_locus_code && l.final_locus_code !== l.code ? shortCode(l.final_locus_code) : ""],
    ],
    parts: <>
      <Relations rel={rel} />
      {features.length > 0 && (
        <Part title="Features dug as this locus">
          <p>{features.map((f) => [shortCode(f.code), f.feature_type].filter(Boolean).join(" ")).join(" · ")}</p>
        </Part>
      )}
      <Part title={`Baskets (${baskets.length})`}>
        <Grid rows={baskets} empty="No baskets." cols={[
          ["Basket", (b) => txt(b.basket_no) + (Number(b.dup_no) ? ` (${b.dup_no})` : "")],
          ["Date", (b) => fmtDate(b.basket_date)], ["Content", (b) => txt(b.content)], ["Status", (b) => txt(b.status)],
          ["From", (b) => fmtNum(b.from_level), "r"], ["Level", (b) => fmtNum(b.to_level), "r"],
          ["Pottery reading", (b) => txt(b.readings)], ["Obj.", (b) => (Number(b.objects) ? txt(b.objects) : ""), "r"],
          ["Sub of", (b) => txt(b.parent)],
        ]} />
      </Part>
      {objects.length > 0 && (
        <Part title={`Objects (${objects.length})`}>
          <Grid rows={objects} cols={[["Object no.", (o) => txt(o.object_no)], ["Object", (o) => txt(o.object_name)], ["Material", (o) => txt(o.material)], ["Period", (o) => txt(o.period)]]} />
        </Part>
      )}
    </>,
  };
}

async function featureParts(f: Row, id: string): Promise<Parts> {
  const [elev, rel] = await Promise.all([elevationsOf(id), relationsFor("feature", id)]);
  return {
    title: shortCode(f.code) + (Number(f.dup_no) ? ` (${f.dup_no})` : ""),
    subtitle: [f.feature_type, f.phase && `Phase ${f.phase}`, f.period].filter(Boolean).map(txt).join(" · "),
    facts: [["Season", txt(f.season_code)], ["Area", txt(f.area_code)], ["Feature no.", txt(f.feature_no)], ["Dug as locus", shortCode(f.dug_as_code)]],
    parts: <>
      <Relations rel={rel} />
      {elev.length > 0 && (
        <Part title="Elevations">
          <Grid rows={elev} cols={[["Elevation", (e) => fmtNum(e.elevation), "r"], ["Point", (e) => txt(e.point_description)]]} />
        </Part>
      )}
    </>,
  };
}

async function basketParts(b: Row, id: string): Promise<Parts> {
  const [levels, readings, objects, subs] = await Promise.all([basketLevelsOf(id), readingsOf(id), objectsOfBasket(id), subBaskets(id)]);
  const lv = (k: string) => levels.filter((x) => x.kind === k);
  return {
    title: `Basket ${txt(b.basket_no)}${Number(b.dup_no) ? ` (${b.dup_no})` : ""}`,
    subtitle: [shortCode(b.locus_code), b.locus_phase && `Phase ${b.locus_phase}`, b.locus_period].filter(Boolean).map(txt).join(" · "),
    facts: [
      ["Season", txt(b.season_code)], ["Area", txt(b.area_code)], ["Locus", shortCode(b.locus_code)],
      ["Sub-basket of", b.parent_no ? txt(b.parent_no) + (Number(b.parent_dup) ? ` (${b.parent_dup})` : "") : ""],
      ["From level (highest)", fmtNum(b.from_level) + (lv("from").length > 1 ? ` (×${lv("from").length})` : "")],
      ["Level (lowest)", fmtNum(b.to_level) + (lv("to").length > 1 ? ` (×${lv("to").length})` : "")],
    ],
    parts: <>
      {levels.length > 0 && (
        <Part title="Levels">
          <Grid rows={levels} cols={[
            ["", (x) => (x.kind === "from" ? "From" : "Level")], ["Level", (x) => fmtNum(x.level), "r"],
            ["Easting", (x) => fmtNum(x.easting), "r"], ["Northing", (x) => fmtNum(x.northing), "r"], ["Note", (x) => txt(x.note)],
          ]} />
        </Part>
      )}
      <Part title="Pottery reading">
        {readings.length ? <p>{readings.map((r) => [r.period, r.quantity].filter(Boolean).map(txt).join(" ")).join(" · ")}</p> : <p className="text-neutral-500">None.</p>}
      </Part>
      {objects.length > 0 && (
        <Part title={`Objects (${objects.length})`}>
          <Grid rows={objects} cols={[["Object no.", (o) => txt(o.object_no)], ["Object", (o) => txt(o.object_name)], ["Material", (o) => txt(o.material)], ["Period", (o) => txt(o.period)]]} />
        </Part>
      )}
      {subs.length > 0 && (
        <Part title="Sub-baskets">
          <p>{subs.map((s) => txt(s.basket_no) + (s.content ? ` ${s.content}` : "")).join(" · ")}</p>
        </Part>
      )}
    </>,
  };
}

async function objectParts(o: Row, id: string): Promise<Parts> {
  const joins = await joinsOf(id);
  return {
    title: `Object ${txt(o.object_no)}${Number(o.dup_no) ? ` (${o.dup_no})` : ""}`,
    subtitle: [o.object_name, o.material, o.period].filter(Boolean).map(txt).join(" · "),
    facts: [
      ["Basket", txt(o.basket_no) + (Number(o.basket_dup) ? ` (${o.basket_dup})` : "")], ["Locus", shortCode(o.locus_code)],
      ["Season", txt(o.season_code)], ["Area", txt(o.area_code)],
      ["Pottery type", [o.type_code, o.vessel_class].filter(Boolean).map(txt).join(" · ")], ["Locus phase", txt(o.locus_phase)],
    ],
    parts: joins.length > 0 && (
      <Part title="Joins">
        <p>{joins.map((j) => (j.basket_no ? `${j.basket_no}${j.locus ? ` (${shortCode(j.locus)})` : ""}` : txt(j.joined_basket_text))).join(" · ")}</p>
      </Part>
    ),
  };
}

// ------------------------------------------------------------------ pieces

function Facts({ items }: { items: [string, string][] }) {
  const shown = items.filter(([, v]) => v);
  if (!shown.length) return null;
  return (
    <dl className="mt-2 grid grid-cols-4 gap-x-4 gap-y-1">
      {shown.map(([k, v]) => (
        <div key={k}><dt className="text-[8pt] uppercase tracking-wide text-neutral-500">{k}</dt><dd className="m-0 font-medium">{v}</dd></div>
      ))}
    </dl>
  );
}

function Fields({ entity, row }: { entity: EntityKey; row: Row }) {
  return (
    <>
      {sections(ENTITIES[entity]).map(([name, fields]) => {
        const filled = fields.map((fd) => [fd, formatValue(fd, row[fd.col])] as const).filter(([, v]) => v);
        if (!filled.length) return null;
        return (
          <Part key={name} title={name}>
            <dl className="grid grid-cols-4 gap-x-4 gap-y-1">
              {filled.map(([fd, v]) => (
                <div key={fd.col} className={fd.wide || fd.type === "textarea" || v.length > 60 ? "col-span-4" : undefined}>
                  <dt className="text-[8pt] uppercase tracking-wide text-neutral-500">{fd.label}</dt>
                  <dd className="m-0 whitespace-pre-line">{v}</dd>
                </div>
              ))}
            </dl>
          </Part>
        );
      })}
    </>
  );
}

function Relations({ rel }: { rel: Awaited<ReturnType<typeof relationsFor>> }) {
  if (!rel.own.length && !rel.incoming.length) return null;
  const groups = new Map<string, string[]>();
  for (const r of rel.own) {
    const k = RELATION_LABEL[String(r.relation)] ?? String(r.relation);
    groups.set(k, [...(groups.get(k) ?? []), (r.target ? shortCode(r.target) : txt(r.raw_text)) + (Number(r.is_uncertain) ? "?" : "")]);
  }
  return (
    <Part title="Stratigraphy">
      <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-0.5">
        {[...groups].map(([k, v]) => (<Fragment key={k}><dt className="text-neutral-500">{k}</dt><dd className="m-0">{v.join(", ")}</dd></Fragment>))}
      </dl>
      {rel.incoming.length > 0 && (
        <p className="mt-1 text-[9pt] text-neutral-600">
          Recorded on other records: {rel.incoming.map((r) => `${shortCode(r.source)} ${(RELATION_LABEL[String(r.relation)] ?? String(r.relation)).toLowerCase()} this`).join(" · ")}
        </p>
      )}
    </Part>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-3 break-inside-avoid-page">
      <h2 className="mb-1 border-b border-neutral-300 text-[9pt] font-semibold uppercase tracking-wider text-neutral-700">{title}</h2>
      {children}
    </section>
  );
}

function Grid({ rows, cols, empty }: { rows: Row[]; cols: [string, (r: Row) => string, "r"?][]; empty?: string }) {
  if (!rows.length) return empty ? <p className="text-neutral-500">{empty}</p> : null;
  return (
    <table className="w-full border-collapse text-[9pt]">
      <thead>
        <tr>{cols.map(([h, , a], i) => <th key={i} className={`border-b border-neutral-400 px-1 py-0.5 font-semibold ${a ? "text-right" : "text-left"}`}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="break-inside-avoid">
            {cols.map(([, f, a], j) => <td key={j} className={`border-b border-neutral-200 px-1 py-0.5 align-top ${a ? "text-right tabular-nums" : ""}`}>{f(r)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
