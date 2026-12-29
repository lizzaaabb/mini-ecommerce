import type { Db } from "../db/pool.js";
import { notFound } from "../lib/errors.js";

export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  imageUrl: string | null;
  priceCents: number;
  stock: number;
}

const COLUMNS = `id, sku, name, description, image_url AS "imageUrl", price_cents AS "priceCents", stock`;

export async function listProducts(db: Db): Promise<Product[]> {
  const { rows } = await db.query<Product>(`SELECT ${COLUMNS} FROM products WHERE is_active ORDER BY id`);
  return rows;
}

export async function getProduct(db: Db, id: number): Promise<Product> {
  const { rows } = await db.query<Product>(`SELECT ${COLUMNS} FROM products WHERE id = $1 AND is_active`, [id]);
  if (!rows[0]) throw notFound("Product");
  return rows[0];
}
