import "dotenv/config";
import { createPool, type Db } from "../src/db/pool.js";
import { migrate } from "../src/db/migrate.js";
import { createApp } from "../src/http.js";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/checkout_test";

/** A fresh database for the test file: empty schema + all migrations. */
export async function setupTestDb(): Promise<Db> {
  if (!/test/i.test(TEST_DATABASE_URL)) {
    throw new Error("TEST_DATABASE_URL must point to a test database (its name should contain 'test'); the tests wipe it");
  }
  const db = createPool(TEST_DATABASE_URL);
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await migrate(db, () => {});
  return db;
}

export interface Fixture { mug: number; tee: number; bottle: number; cap: number }

/** Known products before each test. */
export async function resetData(db: Db): Promise<Fixture> {
  await db.query("TRUNCATE order_status_history, order_items, orders, products RESTART IDENTITY CASCADE");
  const { rows } = await db.query<{ id: number; sku: string }>(
    `INSERT INTO products (sku, name, price_cents, stock) VALUES
       ('MUG', 'Mug', 1800, 25),
       ('TEE', 'T-Shirt', 3200, 40),
       ('BOTTLE', 'Bottle', 2900, 5),
       ('CAP', 'Cap', 2700, 0)
     RETURNING id, sku`,
  );
  const id = (sku: string) => rows.find((r) => r.sku === sku)!.id;
  return { mug: id("MUG"), tee: id("TEE"), bottle: id("BOTTLE"), cap: id("CAP") };
}

export const stockOf = async (db: Db, id: number) =>
  (await db.query<{ stock: number }>("SELECT stock FROM products WHERE id = $1", [id])).rows[0]!.stock;

export const count = async (db: Db, table: string) =>
  (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0]!.n;

export const makeApp = (db: Db) => createApp(db);

export const customer = { name: "Nino Beridze", email: "nino@example.com" };
