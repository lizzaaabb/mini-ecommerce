import pg from "pg";
import { config } from "../config.js";

// BIGINT / NUMERIC come back as strings by default; COUNT(*) etc. are small here, so read them as numbers
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));

export function createPool(connectionString = config.databaseUrl) {
  return new pg.Pool({
    connectionString,
    max: 10,
    ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
  });
}

export const pool = createPool();
export type Db = pg.Pool;
export type Tx = pg.PoolClient;

/**
 * Runs `fn` inside a transaction. Commits if it resolves, rolls back if it throws.
 */
export async function withTransaction<T>(db: Db, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
