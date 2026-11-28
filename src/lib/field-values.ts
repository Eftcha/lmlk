import type { FieldDef } from "@/lib/entities";

// Checking and normalising a typed field value. Shared by the full edit form and inline editing,
// so both accept exactly the same input.

export type Parsed = { ok: true; value: string | number | null } | { ok: false; error: string };

export function parseField(fd: FieldDef, raw: string): Parsed {
  const s = fd.type === "textarea" ? raw.replace(/\r\n/g, "\n").replace(/\s+$/, "") : raw.trim();
  if (s === "") return { ok: true, value: null };
  switch (fd.type) {
    case "decimal": {
      const t = s.replace(",", ".");
      if (!/^-?\d+(\.\d+)?$/.test(t)) return { ok: false, error: "Enter a number, e.g. 338.76" };
      const n = Number(t);
      const max = fd.col === "easting" || fd.col === "northing" ? 1e8 : 1e4;
      if (Math.abs(n) >= max) return { ok: false, error: "Number is too large" };
      return { ok: true, value: n.toFixed(3) };
    }
    case "int":
      if (!/^\d+$/.test(s) || Number(s) > 65535) return { ok: false, error: "Enter a whole number" };
      return { ok: true, value: Number(s) };
    case "date": {
      const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m || isNaN(Date.parse(s))) return { ok: false, error: "Enter a valid date" };
      return { ok: true, value: s };
    }
    case "bool":
      if (s !== "1" && s !== "0") return { ok: false, error: "Choose Yes or No" };
      return { ok: true, value: Number(s) };
    default:
      if (fd.max && [...s].length > fd.max) return { ok: false, error: `At most ${fd.max} characters` };
      return { ok: true, value: s };
  }
}

/** A stored value in the same shape parseField() produces, for comparison and history. */
export function normField(fd: FieldDef, v: unknown): string | number | null {
  if (v === null || v === undefined || v === "") return null;
  if (fd.type === "decimal") return Number(v).toFixed(3);
  if (fd.type === "int" || fd.type === "bool") return Number(v);
  return String(v);
}

/** The value as it appears in an input box. */
export function inputValue(fd: FieldDef, v: unknown): string {
  if (v === null || v === undefined) return "";
  if (fd.type === "decimal" || fd.type === "bool" || fd.type === "int") return String(Number(v));
  return String(v);
}
