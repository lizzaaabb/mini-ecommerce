import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Db } from "../src/db/pool.js";
import { count, customer, makeApp, resetData, setupTestDb, stockOf, type Fixture } from "./helpers.js";
import { SHIPPING_CENTS } from "../src/lib/pricing.js";

let db: Db, f: Fixture, app: ReturnType<typeof makeApp>;
beforeAll(async () => { db = await setupTestDb(); app = makeApp(db); });
beforeEach(async () => { f = await resetData(db); });
afterAll(async () => { await db.end(); });

const order = (items: { productId: number; quantity: number }[], extra: Record<string, unknown> = {}) =>
  request(app).post("/api/orders").send({ customer, items, ...extra });

describe("placing an order", () => {
  it("saves the order and its items, takes the stock and returns server-calculated totals", async () => {
    const res = await order([{ productId: f.mug, quantity: 2 }, { productId: f.tee, quantity: 1 }]).expect(201);
    const o = res.body.order;
    expect(o).toMatchObject({
      status: "pending",
      customer,
      subtotalCents: 2 * 1800 + 3200,
      shippingCents: 0,
      totalCents: 6800,
    });
    expect(o.items).toEqual([
      { productId: f.mug, productName: "Mug", unitPriceCents: 1800, quantity: 2, lineTotalCents: 3600 },
      { productId: f.tee, productName: "T-Shirt", unitPriceCents: 3200, quantity: 1, lineTotalCents: 3200 },
    ]);
    expect(await stockOf(db, f.mug)).toBe(23);
    expect(await stockOf(db, f.tee)).toBe(39);
    expect(await count(db, "order_items")).toBe(2);

    const fetched = await request(app).get(`/api/orders/${o.id}`).expect(200);
    expect(fetched.body.order).toEqual(o);
  });

  it("adds shipping under the free-shipping amount", async () => {
    const res = await order([{ productId: f.mug, quantity: 1 }]).expect(201);
    expect(res.body.order).toMatchObject({ subtotalCents: 1800, shippingCents: SHIPPING_CENTS, totalCents: 1800 + SHIPPING_CENTS });
  });

  it("ignores prices sent by the client", async () => {
    const res = await order([{ productId: f.tee, quantity: 1, priceCents: 1 } as never], { totalCents: 1 }).expect(201);
    expect(res.body.order.totalCents).toBe(3200 + SHIPPING_CENTS);
  });

  it("merges the same product sent twice into one line", async () => {
    const res = await order([{ productId: f.mug, quantity: 1 }, { productId: f.mug, quantity: 2 }]).expect(201);
    expect(res.body.order.items).toHaveLength(1);
    expect(res.body.order.items[0].quantity).toBe(3);
  });

  it("validates the request", async () => {
    await order([{ productId: f.mug, quantity: 0 }]).expect(400);
    await order([{ productId: f.mug, quantity: 100 }]).expect(400);
    await order([]).expect(400);
    const bad = await request(app).post("/api/orders").send({ customer: { name: "", email: "nope" }, items: [{ productId: f.mug, quantity: 1 }] }).expect(400);
    expect(bad.body.error.details.map((d: { path: string }) => d.path)).toEqual(["customer.name", "customer.email"]);
    await request(app).post("/api/orders").set("Content-Type", "application/json").send("{oops").expect(400);
    expect(await count(db, "orders")).toBe(0);
  });

  it("refuses unknown products", async () => {
    const res = await order([{ productId: 9999, quantity: 1 }]).expect(422);
    expect(res.body.error).toMatchObject({ code: "unknown_product", details: { productIds: [9999] } });
  });
});

describe("inventory", () => {
  it("refuses more than is in stock and changes nothing", async () => {
    const res = await order([{ productId: f.bottle, quantity: 6 }]).expect(409);
    expect(res.body.error).toMatchObject({
      code: "insufficient_stock",
      details: { items: [{ productId: f.bottle, requested: 6, available: 5 }] },
    });
    expect(await stockOf(db, f.bottle)).toBe(5);
    expect(await count(db, "orders")).toBe(0);
  });

  it("refuses sold-out products", async () => {
    await order([{ productId: f.cap, quantity: 1 }]).expect(409);
  });

  it("rolls back the whole order when one line fails (no partial stock changes)", async () => {
    await order([{ productId: f.mug, quantity: 2 }, { productId: f.bottle, quantity: 99 }]).expect(409);
    expect(await stockOf(db, f.mug)).toBe(25);
    expect(await count(db, "orders")).toBe(0);
    expect(await count(db, "order_items")).toBe(0);
  });

  it("can sell the last unit exactly", async () => {
    await order([{ productId: f.bottle, quantity: 5 }]).expect(201);
    expect(await stockOf(db, f.bottle)).toBe(0);
    await order([{ productId: f.bottle, quantity: 1 }]).expect(409);
  });
});

describe("concurrent purchases", () => {
  it("20 people buying the last 5 bottles at once: exactly 5 succeed, stock never goes below 0", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => order([{ productId: f.bottle, quantity: 1 }])));
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(5);
    expect(statuses.filter((s) => s === 409)).toHaveLength(15);
    expect(await stockOf(db, f.bottle)).toBe(0);
    expect(await count(db, "orders")).toBe(5);
  });

  it("orders sharing products in different order don't deadlock and keep stock consistent", async () => {
    const a = () => order([{ productId: f.mug, quantity: 1 }, { productId: f.tee, quantity: 1 }]);
    const b = () => order([{ productId: f.tee, quantity: 1 }, { productId: f.mug, quantity: 1 }]);
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? a() : b())));
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(await stockOf(db, f.mug)).toBe(15);
    expect(await stockOf(db, f.tee)).toBe(30);
  });
});

describe("idempotency", () => {
  it("the same Idempotency-Key returns the same order and takes stock only once", async () => {
    const send = () => order([{ productId: f.bottle, quantity: 2 }]).set("Idempotency-Key", "checkout-attempt-123");
    const first = await send().expect(201);
    const again = await send().expect(200);
    expect(again.body.order.id).toBe(first.body.order.id);
    expect(await stockOf(db, f.bottle)).toBe(3);
    expect(await count(db, "orders")).toBe(1);
  });

  it("parallel retries with one key create a single order", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => order([{ productId: f.mug, quantity: 1 }]).set("Idempotency-Key", "double-click-key")),
    );
    expect(new Set(results.map((r) => r.body.order?.id)).size).toBe(1);
    expect(await count(db, "orders")).toBe(1);
    expect(await stockOf(db, f.mug)).toBe(24);
  });
});

describe("order status", () => {
  const place = async () => (await order([{ productId: f.bottle, quantity: 2 }]).expect(201)).body.order.id as string;
  const setStatus = (id: string, status: string) => request(app).patch(`/api/orders/${id}/status`).send({ status });

  it("moves through pending -> paid -> shipped -> delivered and records history", async () => {
    const id = await place();
    for (const s of ["paid", "shipped", "delivered"]) {
      const res = await setStatus(id, s).expect(200);
      expect(res.body.order.status).toBe(s);
    }
    const { rows } = await db.query("SELECT from_status, to_status FROM order_status_history WHERE order_id = $1 ORDER BY id", [id]);
    expect(rows.map((r) => `${r.from_status ?? "-"}>${r.to_status}`)).toEqual(["->pending", "pending>paid", "paid>shipped", "shipped>delivered"]);
  });

  it("rejects transitions that make no sense", async () => {
    const id = await place();
    const res = await setStatus(id, "delivered").expect(409);
    expect(res.body.error).toMatchObject({ code: "invalid_status_transition", details: { from: "pending", allowed: ["paid", "cancelled"] } });
    await setStatus(id, "bogus").expect(400);
  });

  it("cancelling puts the items back in stock; a cancelled order stays cancelled", async () => {
    const id = await place();
    expect(await stockOf(db, f.bottle)).toBe(3);
    await setStatus(id, "cancelled").expect(200);
    expect(await stockOf(db, f.bottle)).toBe(5);
    await setStatus(id, "paid").expect(409);
    await setStatus(id, "cancelled").expect(409); // no double restock
    expect(await stockOf(db, f.bottle)).toBe(5);
  });

  it("can't cancel after shipping", async () => {
    const id = await place();
    await setStatus(id, "paid").expect(200);
    await setStatus(id, "shipped").expect(200);
    await setStatus(id, "cancelled").expect(409);
  });

  it("404 for unknown orders", async () => {
    await request(app).get("/api/orders/00000000-0000-0000-0000-000000000000").expect(404);
    await request(app).get("/api/orders/not-a-uuid").expect(404);
    await setStatus("00000000-0000-0000-0000-000000000000", "paid").expect(404);
  });
});
