import { Router, type Request } from "express";
import type { Db } from "../db/pool.js";
import { createOrderSchema, cartSchema, idempotencyKeySchema, statusSchema } from "../lib/validation.js";
import { getProduct, listProducts } from "../services/products.js";
import { createOrder, getOrder, listOrders, quoteCart, updateOrderStatus } from "../services/orders.js";
import { notFound } from "../lib/errors.js";

const intParam = (req: Request, name: string) => {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw notFound("Product");
  return n;
};

export function apiRouter(db: Db) {
  const r = Router();

  r.get("/health", async (_req, res) => {
    await db.query("SELECT 1");
    res.json({ ok: true });
  });

  r.get("/products", async (_req, res) => {
    res.json({ products: await listProducts(db) });
  });

  r.get("/products/:id", async (req, res) => {
    res.json({ product: await getProduct(db, intParam(req, "id")) });
  });

  // prices a cart on the server (used by the checkout page); reserves nothing
  r.post("/cart/quote", async (req, res) => {
    res.json(await quoteCart(db, cartSchema.parse(req.body)));
  });

  r.post("/orders", async (req, res) => {
    const input = createOrderSchema.parse(req.body);
    const key = idempotencyKeySchema.parse(req.get("Idempotency-Key") ?? undefined);
    const { order, created } = await createOrder(db, input, key);
    res.status(created ? 201 : 200).json({ order });
  });

  r.get("/orders", async (_req, res) => {
    res.json({ orders: await listOrders(db) });
  });

  r.get("/orders/:id", async (req, res) => {
    res.json({ order: await getOrder(db, String(req.params.id)) });
  });

  // no auth in this assignment: in a real shop this would be an admin-only endpoint
  r.patch("/orders/:id/status", async (req, res) => {
    const { status } = statusSchema.parse(req.body);
    res.json({ order: await updateOrderStatus(db, String(req.params.id), status) });
  });

  return r;
}
