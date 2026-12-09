// Who may do what. Everyone who is signed in can view everything. Adding, changing and deleting records is set
// per role on the Admin → Role rights page (table role_permission); admins may always do everything. A person can
// also be limited to some areas (Admin → Team, table user_area): elsewhere they can only look.
// The signed-in user carries both (src/lib/auth.ts), and every button and server check calls can().
export const ROLES = ["admin", "supervisor", "registrar", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin — everything, including the team list and role rights",
  supervisor: "Area supervisor — usually loci, features, baskets, objects, samples",
  registrar: "Registrar — usually objects, samples, pottery types; edits baskets",
  viewer: "Viewer — usually can look, not change",
};

export type Entity = "locus" | "feature" | "basket" | "object" | "pottery_type" | "archaeobotany";
export type Action = "create" | "edit" | "delete";

export const ENTITY_ORDER: Entity[] = ["locus", "feature", "basket", "object", "archaeobotany", "pottery_type"];
export const ENTITY_LABEL: Record<Entity, string> = {
  locus: "Loci", feature: "Features", basket: "Baskets", object: "Objects", archaeobotany: "Archaeobotany samples", pottery_type: "Pottery types",
};
export const ACTION_LABEL: Record<Action, string> = { create: "Add", edit: "Change", delete: "Delete" };
/** Kinds of record that can be deleted at all (src/app/delete-actions.ts). */
export const DELETABLE: Entity[] = ["locus", "feature", "basket", "object"];
/** Kinds of record that belong to an area (objects and samples through their basket). Pottery types do not. */
export const AREA_BOUND: Entity[] = ["locus", "feature", "basket", "object", "archaeobotany"];

/** What can() needs to know about a person: their role, their role's rights ("locus:edit"…) and their areas. */
export type Grants = { role: Role; rights: string[]; areas: string[] };

/**
 * May this person do this to this kind of record? Pass `area` (the record's area, null if it has none) to also
 * check their area limit; leave it out to ask "may they do it anywhere at all" (e.g. to show an "Add" button).
 */
export function can(who: Grants | null | undefined, action: Action, entity: Entity, area?: string | null): boolean {
  if (!who) return false;
  if (who.role === "admin") return true;
  if (!who.rights.includes(`${entity}:${action}`)) return false;
  if (area === undefined || !who.areas.length || !AREA_BOUND.includes(entity)) return true;
  return area !== null && who.areas.includes(area);
}

/** The message when can() said no. */
export function refusal(who: Grants, action: Action, entity: Entity, area?: string | null): string {
  if (who.role !== "admin" && who.rights.includes(`${entity}:${action}`) && area !== undefined && who.areas.length) {
    return `You can change records only in your own area${who.areas.length > 1 ? "s" : ""} (${who.areas.join(", ")}). This one is in ${area ?? "no area"}.`;
  }
  return `Your role (${who.role}) cannot ${action === "create" ? "add" : action} this kind of record.`;
}

export const isRole = (v: string): v is Role => (ROLES as readonly string[]).includes(v);
export const isEntity = (v: string): v is Entity => (ENTITY_ORDER as string[]).includes(v);
