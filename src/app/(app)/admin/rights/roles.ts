import type { Role } from "@/lib/permissions";

/** Roles whose rights are set on the Role rights page. Admins always have every right. */
export const EDITABLE_ROLES: Exclude<Role, "admin">[] = ["supervisor", "registrar", "viewer"];
