// Human-readable addresses for every record type.
const dupQ = (dup?: number | null) => (dup ? `?dup=${dup}` : "");

export const href = {
  locus: (s: number, a: string, no: number) => `/loci/${s}/${encodeURIComponent(a)}/${no}`,
  feature: (s: number, a: string, no: number, dup?: number | null) => `/features/${s}/${encodeURIComponent(a)}/${no}${dupQ(dup)}`,
  basket: (no: string, dup?: number | null) => `/baskets/${encodeURIComponent(no)}${dupQ(dup)}`,
  /** object_no is 'basket/serial'; the slash becomes a path segment. */
  object: (objectNo: string, dup?: number | null) =>
    `/objects/${objectNo.split("/").map(encodeURIComponent).join("/")}${dupQ(dup)}`,
  type: (code: string) => `/types/${encodeURIComponent(code)}`,
  botany: (id: string) => `/botany/${id}`,
};

/** The detail page of a record row, as loaded from its table. */
export function detailHref(entity: string, r: Record<string, unknown>): string {
  switch (entity) {
    case "locus": return href.locus(Number(r.season_code), String(r.area_code), Number(r.locus_no));
    case "feature": return href.feature(Number(r.season_code), String(r.area_code), Number(r.feature_no), Number(r.dup_no));
    case "basket": return href.basket(String(r.basket_no), Number(r.dup_no));
    case "object": return href.object(String(r.object_no), Number(r.dup_no));
    case "pottery_type": return href.type(String(r.type_code));
    default: return href.botany(String(r.id));
  }
}

export const editHref = (entity: string, id: string) => `/edit/${entity}/${id}`;

/** 'AZK/12/W1/L100' -> locus or feature href. */
export function hrefForCode(code: string | null | undefined): string | null {
  const m = code?.match(/^AZK\/(\d+)\/([^/]+)\/([LF])(\d+)$/);
  if (!m) return null;
  return m[3] === "L" ? href.locus(+m[1], m[2], +m[4]) : href.feature(+m[1], m[2], +m[4]);
}
