// Display helpers shared by server and client components.

/** '2012-07-15' -> '15/07/2012' (the format used in FileMaker). */
export function fmtDate(v: unknown): string {
  if (!v) return "";
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
}

/** '338.760' -> '338.76'; keeps text that is not a number. */
export function fmtNum(v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : String(v);
}

export function fmtBool(v: unknown): string {
  if (v === null || v === undefined) return "";
  return Number(v) ? "Yes" : "No";
}

export const STATUS_LABEL: Record<string, string> = {
  "+": "Keep",
  "--": "Don't keep",
  R: "Restoration",
  W: "Goes with other baskets",
};

export function fmtStatus(v: unknown): string {
  if (!v) return "";
  const s = String(v);
  return STATUS_LABEL[s] ? `${s}  ${STATUS_LABEL[s]}` : s;
}
