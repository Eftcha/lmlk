// Who may do what. Everyone who is signed in can view everything; this table decides
// creating and editing. Change it here and every button and server check follows.
export const ROLES = ["admin", "supervisor", "registrar", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin — everything, including the team list",
  supervisor: "Area supervisor — loci, features, baskets, objects, samples",
  registrar: "Registrar — objects, samples, pottery types; edits baskets",
  viewer: "Viewer — can look, not change",
};

export type Entity = "locus" | "feature" | "basket" | "object" | "pottery_type" | "archaeobotany";
export type Action = "create" | "edit";

const MATRIX: Record<Entity, Record<Action, Role[]>> = {
  locus: { create: ["admin", "supervisor"], edit: ["admin", "supervisor"] },
  feature: { create: ["admin", "supervisor"], edit: ["admin", "supervisor"] },
  basket: { create: ["admin", "supervisor"], edit: ["admin", "supervisor", "registrar"] },
  object: { create: ["admin", "supervisor", "registrar"], edit: ["admin", "supervisor", "registrar"] },
  archaeobotany: { create: ["admin", "supervisor", "registrar"], edit: ["admin", "supervisor", "registrar"] },
  pottery_type: { create: ["admin", "registrar"], edit: ["admin", "registrar"] },
};

export function can(role: Role | null | undefined, action: Action, entity: Entity): boolean {
  return !!role && MATRIX[entity][action].includes(role);
}

export const isRole = (v: string): v is Role => (ROLES as readonly string[]).includes(v);
