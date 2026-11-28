// Adds (or updates) a team member, mainly to create the first admin before anyone can sign in.
//
//   npm run user:add -- --email someone@gmail.com --name "Full Name" --role admin
//
// Roles: admin, supervisor, registrar, viewer. Sign-in is with that Google account.
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import mysql from "mysql2/promise";

const { values: a } = parseArgs({ options: { email: { type: "string" }, name: { type: "string" }, role: { type: "string", default: "admin" } } });
const ROLES = ["admin", "supervisor", "registrar", "viewer"];
const email = (a.email ?? "").trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !a.name || !ROLES.includes(a.role)) {
  console.error('Usage: npm run user:add -- --email someone@gmail.com --name "Full Name" --role admin|supervisor|registrar|viewer');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const conn = await mysql.createConnection(process.env.DATABASE_URL);
try {
  const [[found]] = await conn.query("SELECT id FROM app_user WHERE LOWER(email) = ?", [email]);
  if (found) {
    await conn.query("UPDATE app_user SET display_name = ?, role = ?, is_active = TRUE WHERE id = ?", [a.name, a.role, found.id]);
    console.log(`Updated ${email}: role ${a.role}, access on.`);
  } else {
    await conn.query("INSERT INTO app_user (id, email, display_name, role, is_active) VALUES (?, ?, ?, ?, TRUE)", [randomUUID(), email, a.name, a.role]);
    console.log(`Added ${email} as ${a.role}. Sign in with that Google account.`);
  }
} finally {
  await conn.end();
}
