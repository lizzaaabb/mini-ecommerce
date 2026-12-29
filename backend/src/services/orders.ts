import type { Db, Tx } from "../db/pool.js";
import { withTransaction } from "../db/pool.js";
import { AppError, insufficientStock, notFound, type StockProblem } from "../lib/errors.js";
import { lineTotal, totals } from "../lib/pricing.js";
import type { CartInput, CreateOrderInput, OrderStatus } from "../lib/validation.js";

export interface OrderItem {
  productId: number;
  productName: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}
export interface Order {
  id: string;
  status: OrderStatus;
  customer: { name: string; email: string };
  items: OrderItem[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  updatedAt: string;
}

/** Same product twice in the request -> one line with the quantities added up. */
function mergeLines(items: CartInput["items"]): Map<number, number> {
  const merged = new Map<number, number>();
  for (const { productId, quantity } of items) merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  return merged;
}

interface ProductRow { id: number; name: string; price_cents: number; stock: number }

/**
 * Prices a cart from the database and checks stock. Used by the checkout page before the order
 * is placed (nothing is reserved here), and inside createOrder with the rows locked.
 */
async function priceCart(q: Db | Tx, items: CartInput["items"], lock: boolean) {
  const wanted = mergeLines(items);
  const ids = [...wanted.keys()].sort((a, b) => a - b);
  // Locking rows in a fixed order (by id) means two orders that share products always wait
  // for each other in the same order, so they can never deadlock.
  const { rows } = await q.query<ProductRow>(
    `SELECT id, name, price_cents, stock FROM products
      WHERE id = ANY($1::int[]) AND is_active
      ORDER BY id ${lock ? "FOR UPDATE" : ""}`,
    [ids],
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const missing = ids.filter((id) => !byId.has(id));
  if (missing.length) {
    throw new AppError(422, "unknown_product", "Some products no longer exist", { productIds: missing });
  }
  const lines = ids.map((id) => {
    const p = byId.get(id)!;
    const quantity = wanted.get(id)!;
    return { productId: id, productName: p.name, unitPriceCents: p.price_cents, quantity, stock: p.stock };
  });
  const problems: StockProblem[] = lines
    .filter((l) => l.quantity > l.stock)
    .map((l) => ({ productId: l.productId, name: l.productName, requested: l.quantity, available: l.stock }));
  return { lines, problems, ...totals(lines) };
}

/** Server-side quote for the checkout page: real prices, totals and stock problems (if any). */
export async function quoteCart(db: Db, input: CartInput) {
  const q = await priceCart(db, input.items, false);
  return {
    items: q.lines.map((l) => ({ ...l, lineTotalCents: lineTotal(l) })),
    subtotalCents: q.subtotalCents,
    shippingCents: q.shippingCents,
    totalCents: q.totalCents,
    problems: q.problems,
  };
}

/**
 * Places an order. Everything happens in one transaction:
 *   1. lock the product rows (SELECT ... FOR UPDATE), so concurrent orders for the same product
 *      run one after another instead of both seeing the same stock
 *   2. check stock, compute prices and totals from the database
 *   3. decrease stock, insert the order, its items and the first status
 * If anything fails, nothing is saved and no stock is taken.
 *
 * With an idempotency key, sending the same request again (double click, network retry)
 * returns the order that was already created instead of creating a second one.
 */
export async function createOrder(db: Db, input: CreateOrderInput, idempotencyKey?: string): Promise<{ order: Order; created: boolean }> {
  if (idempotencyKey) {
    const existing = await findByIdempotencyKey(db, idempotencyKey);
    if (existing) return { order: existing, created: false };
  }
  try {
    const order = await withTransaction(db, async (tx) => {
      const q = await priceCart(tx, input.items, true);
      if (q.problems.length) throw insufficientStock(q.problems);

      await tx.query(
        `UPDATE products p SET stock = p.stock - x.qty, updated_at = now()
           FROM unnest($1::int[], $2::int[]) AS x(id, qty)
          WHERE p.id = x.id`,
        [q.lines.map((l) => l.productId), q.lines.map((l) => l.quantity)],
      );
      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO orders (customer_name, customer_email, subtotal_cents, shipping_cents, total_cents, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [input.customer.name, input.customer.email, q.subtotalCents, q.shippingCents, q.totalCents, idempotencyKey ?? null],
      );
      const orderId = rows[0]!.id;
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity, line_total_cents)
         SELECT $1, * FROM unnest($2::int[], $3::text[], $4::int[], $5::int[], $6::int[])`,
        [
          orderId,
          q.lines.map((l) => l.productId),
          q.lines.map((l) => l.productName),
          q.lines.map((l) => l.unitPriceCents),
          q.lines.map((l) => l.quantity),
          q.lines.map((l) => lineTotal(l)),
        ],
      );
      await tx.query(`INSERT INTO order_status_history (order_id, from_status, to_status) VALUES ($1, NULL, 'pending')`, [orderId]);
      return (await loadOrder(tx, orderId))!;
    });
    return { order, created: true };
  } catch (err) {
    // two requests with the same key at the same moment: the second one hits the UNIQUE constraint
    if (idempotencyKey && (err as { code?: string }).code === "23505") {
      const existing = await findByIdempotencyKey(db, idempotencyKey);
      if (existing) return { order: existing, created: false };
    }
    throw err;
  }
}

async function findByIdempotencyKey(db: Db, key: string): Promise<Order | null> {
  const { rows } = await db.query<{ id: string }>("SELECT id FROM orders WHERE idempotency_key = $1", [key]);
  return rows[0] ? loadOrder(db, rows[0].id) : null;
}

async function loadOrder(q: Db | Tx, id: string): Promise<Order | null> {
  const { rows } = await q.query(
    `SELECT id, status, customer_name, customer_email, subtotal_cents, shipping_cents, total_cents, created_at, updated_at
       FROM orders WHERE id = $1`,
    [id],
  );
  const o = rows[0];
  if (!o) return null;
  const items = await q.query<OrderItem>(
    `SELECT product_id AS "productId", product_name AS "productName", unit_price_cents AS "unitPriceCents",
            quantity, line_total_cents AS "lineTotalCents"
       FROM order_items WHERE order_id = $1 ORDER BY id`,
    [id],
  );
  return {
    id: o.id,
    status: o.status,
    customer: { name: o.customer_name, email: o.customer_email },
    items: items.rows,
    subtotalCents: o.subtotal_cents,
    shippingCents: o.shipping_cents,
    totalCents: o.total_cents,
    createdAt: new Date(o.created_at).toISOString(),
    updatedAt: new Date(o.updated_at).toISOString(),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getOrder(db: Db, id: string): Promise<Order> {
  if (!UUID.test(id)) throw notFound("Order");
  const order = await loadOrder(db, id);
  if (!order) throw notFound("Order");
  return order;
}

export async function listOrders(db: Db, limit = 50) {
  const { rows } = await db.query(
    `SELECT id, status, customer_name AS "customerName", total_cents AS "totalCents", created_at AS "createdAt"
       FROM orders ORDER BY created_at DESC LIMIT $1`,
    [limit],
  );
  return rows;
}

/** Which status can follow which. Cancelling is only possible before the parcel ships. */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

/**
 * Moves an order to a new status. The order row is locked so two admins can't change it at once.
 * Cancelling puts the items back in stock, in the same transaction.
 */
export async function updateOrderStatus(db: Db, id: string, to: OrderStatus): Promise<Order> {
  if (!UUID.test(id)) throw notFound("Order");
  return withTransaction(db, async (tx) => {
    const { rows } = await tx.query<{ status: OrderStatus }>("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [id]);
    if (!rows[0]) throw notFound("Order");
    const from = rows[0].status;
    if (!TRANSITIONS[from].includes(to)) {
      throw new AppError(409, "invalid_status_transition", `An order that is ${from} cannot become ${to}`, {
        from, to, allowed: TRANSITIONS[from],
      });
    }
    if (to === "cancelled") {
      // lock the products in id order first (same order as createOrder), then give the stock back
      await tx.query(
        `SELECT id FROM products WHERE id IN (SELECT product_id FROM order_items WHERE order_id = $1) ORDER BY id FOR UPDATE`,
        [id],
      );
      await tx.query(
        `UPDATE products p SET stock = p.stock + i.quantity, updated_at = now()
           FROM order_items i WHERE i.order_id = $1 AND p.id = i.product_id`,
        [id],
      );
    }
    await tx.query("UPDATE orders SET status = $2, updated_at = now() WHERE id = $1", [id, to]);
    await tx.query("INSERT INTO order_status_history (order_id, from_status, to_status) VALUES ($1, $2, $3)", [id, from, to]);
    return (await loadOrder(tx, id))!;
  });
}
