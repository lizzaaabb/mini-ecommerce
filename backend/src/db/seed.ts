/**
 * Sample catalog. Safe to run on every start: products that already exist (same SKU) are left alone,
 * so stock that was sold is not reset. `npm run seed -- --reset` puts the sample stock and prices back.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Db } from "./pool.js";

export const SAMPLE_PRODUCTS = [
  { sku: "MUG-001", name: "Ceramic Mug", description: "Stoneware mug, 350 ml, dishwasher safe.", price_cents: 1800, stock: 25 },
  { sku: "TEE-001", name: "Organic Cotton T-Shirt", description: "Heavyweight 220 gsm tee, relaxed fit.", price_cents: 3200, stock: 40 },
  { sku: "BAG-001", name: "Canvas Tote Bag", description: "Waxed canvas with leather handles.", price_cents: 4500, stock: 12 },
  { sku: "NB-001", name: "Dot Grid Notebook", description: "A5, 160 pages, lay-flat binding.", price_cents: 1450, stock: 60 },
  { sku: "BTL-001", name: "Insulated Bottle", description: "Keeps drinks cold for 24 h, 750 ml.", price_cents: 2900, stock: 3 },
  { sku: "CDL-001", name: "Soy Candle", description: "Cedar & fig, 40 h burn time.", price_cents: 2200, stock: 18 },
  { sku: "CAP-001", name: "Wool Cap", description: "Merino wool, one size.", price_cents: 2700, stock: 0 },
  { sku: "PEN-001", name: "Brass Pen", description: "Solid brass, refillable.", price_cents: 3900, stock: 8 },
];

export async function seed(db: Db, { reset = false } = {}): Promise<number> {
  let added = 0;
  for (const p of SAMPLE_PRODUCTS) {
    const r = await db.query(
      `INSERT INTO products (sku, name, description, price_cents, stock)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (sku) DO ${reset ? `UPDATE
         SET name = EXCLUDED.name, description = EXCLUDED.description,
             price_cents = EXCLUDED.price_cents, stock = EXCLUDED.stock, updated_at = now()` : "NOTHING"}`,
      [p.sku, p.name, p.description, p.price_cents, p.stock],
    );
    added += r.rowCount ?? 0;
  }
  return added;
}

// `npm run seed`
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { pool } = await import("./pool.js");
  const reset = process.argv.includes("--reset");
  try {
    const n = await seed(pool, { reset });
    console.log(reset ? `reset ${n} sample products` : `added ${n} new sample products (existing ones left as they are)`);
  } finally { await pool.end(); }
}
