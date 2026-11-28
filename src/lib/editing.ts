import "server-only";

// Editing is switched on per server with EDITING_ENABLED=true. There are no logins yet,
// so it must stay off on any server that others can reach until sign-in is built.
export function editingEnabled(): boolean {
  return process.env.EDITING_ENABLED === "true";
}
