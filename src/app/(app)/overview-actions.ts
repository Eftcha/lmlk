"use server";

import { refresh } from "next/cache";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** Remembers the area a person works in (Overview page), on their account, for every device. */
export async function setHomeArea(area: string) {
  const u = await currentUser();
  if (!u) throw new Error("Sign in first");
  const a = area.trim().toUpperCase();
  if (!/^[A-Z]\d{0,2}$/.test(a)) throw new Error("Unknown area");
  await db().query("UPDATE app_user SET home_area = ? WHERE id = ?", [a, u.id]);
  refresh();
}
