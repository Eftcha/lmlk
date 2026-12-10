import Link from "next/link";
import { connection } from "next/server";
import { A, Badge, Empty, FieldGrid, Section, btn, formatValue, type PhotoItem } from "@/components/app-ui";
import { historyOf, relationsFor, RELATION_LABEL } from "@/lib/data";
import { currentUser } from "@/lib/auth";
import { can, type Entity } from "@/lib/permissions";
import { ENTITIES, sections, type EntityKey } from "@/lib/entities";
import { linkTexts } from "@/lib/refs";
import type { RefContext } from "@/lib/refs-parse";
import { AddRelation, RemoveRelation } from "@/components/relation-editor";
import { PhotoManager } from "@/components/photo-manager";
import { hrefForCode } from "@/lib/urls";

type Row = Record<string, unknown>;

/** All field sections of a record, with references in text turned into links. */
export async function RecordSections({ entity, row, ctx, only, skip, editable = false }: {
  entity: EntityKey; row: Row; ctx: RefContext; only?: string[]; skip?: string[]; editable?: boolean;
}) {
  const def = ENTITIES[entity];
  const links = await linkTexts(
    def.fields.filter((f) => f.refs && row[f.col]).map((f) => ({ key: f.col, text: String(row[f.col]), ctx, bare: f.bare })),
  );
  return (
    <>
      {sections(def)
        .filter(([name]) => (!only || only.includes(name)) && !skip?.includes(name))
        // For viewers, sections with nothing recorded are left out; editors see them, to fill in.
        .filter(([, fields]) => editable ? fields.some((f) => !f.readOnly || formatValue(f, row[f.col]) !== "") : fields.some((f) => formatValue(f, row[f.col]) !== ""))
        .map(([name, fields]) => (
          <Section key={name} title={name}>
            <FieldGrid fields={fields} row={row} links={links} editable={editable} />
          </Section>
        ))}
    </>
  );
}

/** The Images tab, from photos the page already loaded. */
/** The Images tab: the gallery, and for those who may edit the record, Add photos / Arrange / Remove. */
export function ImagesPanel({ photos, entity, id, editable = false }: { photos: PhotoItem[]; entity: Entity; id: string; editable?: boolean }) {
  const attached = photos.filter((p) => p.file_status === "attached").length;
  return (
    <Section title="Images" aside={`${attached} attached${photos.length > attached ? `, ${photos.length - attached} not attached yet` : ""}`}>
      <PhotoManager entity={entity} id={id} photos={photos} editable={editable} />
    </Section>
  );
}

export async function Stratigraphy({ kind, id, editable = false }: { kind: "locus" | "feature"; id: string; editable?: boolean }) {
  const { own, incoming } = await relationsFor(kind, id);
  const group = <T extends Row>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) m.set(String(r.relation), [...(m.get(String(r.relation)) ?? []), r]);
    return [...m.entries()];
  };
  return (
    <Section title="Stratigraphy">
      {!own.length && !incoming.length ? (
        editable ? null : <Empty>No stratigraphic relations recorded.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-medium text-muted-foreground">Recorded on this record</h3>
            {!own.length ? <Empty>None.</Empty> : (
              <dl className="space-y-1.5 text-sm">
                {group(own).map(([rel, rs]) => (
                  <div key={rel} className="flex gap-3">
                    <dt className="w-28 shrink-0 text-muted-foreground">{RELATION_LABEL[rel] ?? rel}</dt>
                    <dd className="flex flex-wrap gap-x-3 gap-y-1">
                      {rs.map((r, i) =>
                        r.target ? (
                          <span key={i} className="inline-flex items-center">
                            <A preview href={hrefForCode(String(r.target))}>{String(r.target).replace(/^AZK\//, "")}</A>
                            {r.is_uncertain ? "?" : ""}
                            {r.raw_text ? <span className="ml-1 text-xs text-muted-foreground" title="Written in FileMaker as">({String(r.raw_text)})</span> : null}
                            {editable && <RemoveRelation kind={kind} relationId={String(r.id)} label={`${RELATION_LABEL[rel] ?? rel} ${String(r.target).replace(/^AZK\//, "")}`} />}
                          </span>
                        ) : (
                          <span key={i} className="inline-flex items-center">
                            <span className="underline decoration-dotted decoration-muted-foreground/60" title="Not a locus or feature number (or not found)">{String(r.raw_text)}</span>
                            {editable && <RemoveRelation kind={kind} relationId={String(r.id)} label={`${RELATION_LABEL[rel] ?? rel} ${String(r.raw_text)}`} />}
                          </span>
                        ),
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-xs font-medium text-muted-foreground">Recorded on other records, pointing here</h3>
            {!incoming.length ? <Empty>None.</Empty> : (
              <dl className="space-y-1.5 text-sm">
                {group(incoming).map(([rel, rs]) => (
                  <div key={rel} className="flex gap-3">
                    <dt className="w-28 shrink-0 text-muted-foreground">listed as {RELATION_LABEL[rel]?.toLowerCase() ?? rel} by</dt>
                    <dd className="flex flex-wrap gap-x-3 gap-y-1">
                      {rs.map((r, i) => (
                        <span key={i}>
                          <A preview href={hrefForCode(String(r.source))}>{String(r.source).replace(/^AZK\//, "")}</A>
                          {r.is_uncertain ? "?" : ""}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      )}
      {editable && (
        <div className={own.length || incoming.length ? "mt-4" : ""}>
          <AddRelation kind={kind} id={id} options={Object.entries(RELATION_LABEL)} />
        </div>
      )}
    </Section>
  );
}

export async function History({ entity, id }: { entity: EntityKey; id: string }) {
  const rows = await historyOf(entity, id);
  if (!rows.length) return <Empty>No changes made in Tellbook yet. Records imported from FileMaker start here.</Empty>;
  const def = ENTITIES[entity];
  const label = (col: string) => def.fields.find((f) => f.col === col)?.label ?? col;
  const fmt = (col: string, v: unknown) => {
    const fd = def.fields.find((f) => f.col === col);
    return v == null || v === "" ? "(empty)" : fd ? formatValue(fd, v) : String(v);
  };
  return (
    <ol className="relative space-y-3 border-l pl-4 text-sm">
      {rows.map((r, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-primary" />
          <div className="text-xs text-muted-foreground">
            {String(r.server_time).slice(0, 16)}{r.who ? ` · ${String(r.who)}` : ""}
          </div>
          {r.field_name == null ? (
            <div className="font-medium">Record {String(r.new_value ?? "changed")}</div>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">{label(String(r.field_name))}</span>
              <span className="text-muted-foreground line-through">{fmt(String(r.field_name), r.old_value).slice(0, 80)}</span>
              <span>→ {fmt(String(r.field_name), r.new_value).slice(0, 80)}</span>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

/**
 * Shown only to roles that may create this kind of record (Admin → Role rights); with `area` (on a record's page:
 * the new record goes in that area) also only to people who may work in that area.
 */
export async function NewButton({ href, entity, area, children }: { href: string; entity: Entity; area?: string | null; children: React.ReactNode }) {
  await connection();
  const u = await currentUser();
  if (!can(u, "create", entity, area)) return null;
  return <Link href={href} className={btn}>+ {children}</Link>;
}

/** Opens the record as a printable card in a new tab (src/app/print). */
export function PrintButton({ kind, id }: { kind: "locus" | "feature" | "basket" | "object"; id: string }) {
  return <a href={`/print/${kind}/${id}`} target="_blank" rel="noopener" className={btn} title="Print this record as a card">Print</a>;
}

/** Shown only to people who may change this record (their role, and their areas when `area` is given). */
export async function EditButton({ href, entity, area }: { href: string; entity: Entity; area?: string | null }) {
  const u = await currentUser();
  if (!can(u, "edit", entity, area)) return null;
  return <Link href={href} className={btn}>Edit</Link>;
}

export function DupNotice({ dup, copies, what }: { dup: number; copies: number; what: string }) {
  if (copies < 2) return null;
  return (
    <Badge tone="amber">
      {what} number used by {copies} records in FileMaker{dup ? ` — this is duplicate #${dup}` : " — this is the first"}
    </Badge>
  );
}

export function NotFound({ what }: { what: string }) {
  return (
    <div className="space-y-2">
      <h1 className="text-xl font-semibold">{what} not found</h1>
      <p className="text-sm text-muted-foreground">Check the number, or search from the lists.</p>
    </div>
  );
}
