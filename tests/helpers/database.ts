import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";

export async function testDatabase() {
  const db = new PGlite();
  await db.exec(await readFile("scripts/database-test-bootstrap.sql", "utf8"));
  for (const file of (await readdir("supabase/migrations"))
    .filter((name) => name.endsWith(".sql"))
    .sort())
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
  return db;
}
