import "server-only";
import ExcelJS from "exceljs";
import { advField, cleanSpec, parseSpec, type AdvField, type AdvType } from "@/lib/adv-filter";
import { LIST_EXPR, listAll, type ListName, type ListParams } from "@/lib/data";
import { ENTITIES, type EntityKey, type FieldType } from "@/lib/entities";

// Excel export of a list: every record the list shows now (search, season / area, column filters, sort), with
// the record's identification first, then all of its fields as on the record page (fields hidden at the team's
// request are left out, as on screen), then a few figures from related records.

/** "no" = a record number: a number in Excel when it is all digits (basket 52532), text otherwise (52532.1, 52532/50). */
type Kind = "text" | "num" | "date" | "bool" | "no";
type Col = { label: string; expr: string; kind: Kind; width?: number; adv?: boolean };

/** At most this many rows in one file (the whole database has fewer baskets than this). */
export const EXPORT_LIMIT = 60_000;

const c = (label: string, expr: string, kind: Kind = "text", width?: number): Col => ({ label, expr, kind, width });
const KIND: Record<FieldType, Kind> = { text: "text", textarea: "text", status: "text", decimal: "num", int: "num", date: "date", bool: "bool" };

const LEVELS = (kind: "from" | "to") => `(SELECT COUNT(*) FROM basket_level x WHERE x.basket_id = b.id AND x.kind = '${kind}')`;

const DEFS: Record<ListName, { entity: EntityKey; alias: string; lead: Col[]; tail: Col[]; title: string }> = {
  loci: {
    entity: "locus", alias: "l", title: "Loci",
    lead: [c("Locus", "l.code", "text", 16), c("Season", "l.season_code", "num", 8), c("Area", "l.area_code", "text", 7), c("Locus no.", "l.locus_no", "num", 9)],
    tail: [c("Baskets", LIST_EXPR.BASKETS_OF, "num", 9)],
  },
  features: {
    entity: "feature", alias: "f", title: "Features",
    lead: [c("Feature", "f.code", "text", 16), c("Season", "f.season_code", "num", 8), c("Area", "f.area_code", "text", 7),
      c("Feature no.", "f.feature_no", "num", 10), c("Dup", "f.dup_no", "num", 5), c("Dug as locus", "d.code", "text", 16)],
    tail: [],
  },
  baskets: {
    entity: "basket", alias: "b", title: "Baskets",
    lead: [c("Basket", "b.basket_no", "no", 10), c("Dup", "b.dup_no", "num", 5), c("Season", "b.season_code", "num", 8), c("Area", "b.area_code", "text", 7),
      c("Locus", "l.code", "text", 16), c("Sub-basket of", "p.basket_no", "no", 11)],
    tail: [c("From level (highest)", "b.from_level", "num", 11), c("Level (lowest)", "b.to_level", "num", 11),
      c("From levels", LEVELS("from"), "num", 8), c("Levels", LEVELS("to"), "num", 8),
      c("Pottery reading", LIST_EXPR.READINGS, "text", 30)],
  },
  objects: {
    entity: "object", alias: "o", title: "Objects",
    lead: [c("Object no.", "o.object_no", "text", 12), c("Dup", "o.dup_no", "num", 5), c("Basket", "b.basket_no", "no", 10),
      c("Season", "b.season_code", "num", 8), c("Area", "b.area_code", "text", 7), c("Locus", "l.code", "text", 16), c("Pottery type", "t.type_code", "text", 12)],
    tail: [],
  },
  types: {
    entity: "pottery_type", alias: "t", title: "Pottery types",
    lead: [c("Type", "t.type_code", "text", 12)],
    tail: [c("Objects", LIST_EXPR.OBJECTS_OF_TYPE, "num", 9)],
  },
  botany: {
    entity: "archaeobotany", alias: "a", title: "Archaeobotany",
    lead: [c("Basket", "b.basket_no", "no", 10), c("Season", "b.season_code", "num", 8), c("Area", "b.area_code", "text", 7),
      c("Locus", "l.code", "text", 16), c("Phase", "l.phase", "text", 12), c("Period", "l.period", "text", 12)],
    tail: [],
  },
};

export const EXPORT_TITLE = (name: ListName) => DEFS[name].title;

function columnsOf(name: ListName): Col[] {
  const d = DEFS[name];
  const fields = ENTITIES[d.entity].fields.filter((f) => !f.hidden)
    .map((f) => c(f.label, `${d.alias}.${f.col}`, KIND[f.type], f.type === "textarea" ? 40 : f.type === "date" ? 11 : undefined));
  return [...d.lead, ...fields, ...d.tail];
}

const ADV_KIND: Record<AdvType, Kind> = { text: "text", list: "text", num: "num", date: "date", bool: "bool", code: "text", basket: "no" };
/** Related records' values in one cell, distinct and sorted ("Bones, Flint, Pottery"). */
const SEPARATOR = ", ";

/** The column of an advanced-filter field: its catalog expression, or for related records their distinct values joined. */
function advColumn(f: AdvField): Col {
  if (f.rel) {
    const v = `NULLIF(${f.expr}, '')`;
    const order = f.numeric || f.type === "num" ? `${v} + 0` : v;
    return { label: f.label, kind: "text", width: 30, adv: true,
      expr: `(SELECT GROUP_CONCAT(DISTINCT ${v} ORDER BY ${order} SEPARATOR '${SEPARATOR}') FROM ${f.rel.from} WHERE ${f.rel.on})` };
  }
  const kind = f.type === "list" && f.numeric ? "num" : ADV_KIND[f.type];
  return { label: f.label, expr: f.expr, kind, width: kind === "date" ? 11 : f.type === "text" ? 24 : undefined, adv: true };
}

/**
 * Columns for the fields an advanced filter uses (find and omit requests, in the order they first appear), except those
 * already in the file. SQL comes only from the catalog (src/lib/adv-filter.ts), never from the address.
 */
function advColumnsOf(name: ListName, raw: string | undefined, cols: Col[]): Col[] {
  const spec = cleanSpec(name, parseSpec(raw));
  const keys = [...new Set(spec.flatMap((r) => r.c.map(([fk]) => fk)))];
  const out: Col[] = [];
  for (const key of keys) {
    const f = advField(name, key);
    if (!f || (!f.rel && [...cols, ...out].some((col) => col.expr === f.expr))) continue;
    const col = advColumn(f);
    if ([...cols, ...out].some((x) => x.label === col.label)) col.label = `${col.label} (filter)`;
    out.push(col);
  }
  return out;
}

function cell(kind: Kind, v: unknown): ExcelJS.CellValue {
  if (v === null || v === undefined || v === "") return null;
  if (kind === "num") { const n = Number(v); return Number.isFinite(n) ? n : String(v); }
  if (kind === "no") return /^\d{1,9}$/.test(String(v)) ? Number(v) : String(v);
  if (kind === "bool") return Number(v) ? "Yes" : "No";
  if (kind === "date") {
    const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : String(v);
  }
  return String(v);
}

/** The list as an .xlsx file; `total` is the number of records in the list (may be more than the rows written). */
export async function exportList(name: ListName, p: ListParams): Promise<{ data: ArrayBuffer; rows: number; total: number }> {
  const base = columnsOf(name);
  const adv = advColumnsOf(name, p.cols?.adv, base);
  const lead = DEFS[name].lead.length;
  const cols = [...base.slice(0, lead), ...adv, ...base.slice(lead)];
  // Related values joined in one cell may be longer than MySQL's default 1024 characters.
  const hint = adv.some((col) => col.expr.includes("GROUP_CONCAT")) ? "/*+ SET_VAR(group_concat_max_len = 65536) */ " : "";
  const select = hint + cols.map((col, i) => `${col.expr} AS c${i}`).join(", ");
  const { rows, total } = await listAll(name, p, select, EXPORT_LIMIT);

  const wb = new ExcelJS.Workbook();
  wb.creator = "Tellbook";
  wb.created = new Date();
  const ws = wb.addWorksheet(DEFS[name].title, { views: [{ state: "frozen", ySplit: 1, xSplit: 1 }] });
  ws.columns = cols.map((col) => ({
    header: col.label,
    width: col.width ?? Math.max(10, Math.min(24, col.label.length + 2)),
    style: col.kind === "date" ? { numFmt: "dd/mm/yyyy" } : col.width && col.width >= 30 ? { alignment: { wrapText: false } } : {},
  }));
  for (const r of rows) ws.addRow(cols.map((col, i) => cell(col.kind, r[`c${i}`])));
  const head = ws.getRow(1);
  head.font = { bold: true };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDE6DD" } };
  // The advanced filter's own columns stand out in the header.
  cols.forEach((col, i) => {
    if (col.adv) head.getCell(i + 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCE6F0" } };
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };

  const buf = await wb.xlsx.writeBuffer();
  return { data: buf as ArrayBuffer, rows: rows.length, total };
}
