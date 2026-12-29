import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Db } from "../src/db/pool.js";
import { makeApp, resetData, setupTestDb, type Fixture } from "./helpers.js";

let db: Db, f: Fixture, app: ReturnType<typeof makeApp>;
beforeAll(async () => { db = await setupTestDb(); app = makeApp(db); });
beforeEach(async () => { f = await resetData(db); });
afterAll(async () => { await db.end(); });

describe("catalog", () => {
  it("lists active products with price and stock", async () => {
    const res = await request(app).get("/api/products").expect(200);
    expect(res.body.products).toHaveLength(4);
    expect(res.body.products[0]).toMatchObject({ id: f.mug, name: "Mug", priceCents: 1800, stock: 25 });
  });

  it("hides inactive products", async () => {
    await db.query("UPDATE products SET is_active = false WHERE id = $1", [f.cap]);
    const res = await request(app).get("/api/products").expect(200);
    expect(res.body.products.map((p: { id: number }) => p.id)).not.toContain(f.cap);
    await request(app).get(`/api/products/${f.cap}`).expect(404);
  });

  it("returns one product, 404 for unknown or malformed ids", async () => {
    await request(app).get(`/api/products/${f.tee}`).expect(200);
    await request(app).get("/api/products/9999").expect(404);
    await request(app).get("/api/products/abc").expect(404);
  });
});

describe("cart quote", () => {
  it("prices the cart on the server and reports stock problems without reserving anything", async () => {
    const res = await request(app)
      .post("/api/cart/quote")
      .send({ items: [{ productId: f.mug, quantity: 2 }, { productId: f.bottle, quantity: 9 }] })
      .expect(200);
    expect(res.body.subtotalCents).toBe(2 * 1800 + 9 * 2900);
    expect(res.body.problems).toEqual([{ productId: f.bottle, name: "Bottle", requested: 9, available: 5 }]);
    const after = await request(app).get(`/api/products/${f.bottle}`);
    expect(after.body.product.stock).toBe(5);
  });

  it("rejects an empty cart", async () => {
    const res = await request(app).post("/api/cart/quote").send({ items: [] }).expect(400);
    expect(res.body.error.code).toBe("validation_error");
  });
});
