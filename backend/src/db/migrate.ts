/**
 * Minimal migration runner: applies migrations/*.sql in name order, once each.
 * Applied files are recorded in schema_migrations. Each file runs in its own transaction,
 * so a failing migration leaves the database unchanged.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Db } from "./pool.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// works both from src/db (tsx) and dist/src/db (compiled)
const MIGRATIONS_DIR = [path.resolve(here, "../../migrations"), path.resolve(here, "../../../migrations")].find((d) => fs.existsSync(d))!;

export async function migrate(db: Db, log: (msg: string) => void = console.log): Promise<string[]> {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const done = new Set((await db.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  const applied: string[] = [];
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      applied.push(file);
      log(`applied ${file}`);
    } catch (err) {
      await client.query("ROLLBACK");
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`);
    } finally {
      client.release();
    }
  }
  if (!applied.length) log("database is up to date");
  return applied;
}

// `npm run migrate`
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { pool } = await import("./pool.js");
  try { await migrate(pool); } finally { await pool.end(); }
}
