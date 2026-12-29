# Mini Checkout

A small full-stack e-commerce app: browse products, manage a cart, and place orders that are stored in PostgreSQL.

- **frontend/**: React 19 + TypeScript + Vite
- **backend/**: Node.js + Express 5 + TypeScript, plain SQL with `pg`
- **database**: PostgreSQL, with SQL migrations

```
mini-checkout/
├── backend/            REST API
│   ├── migrations/     SQL migrations (001_initial_schema.sql)
│   ├── src/
│   │   ├── db/         connection pool, transactions, migration runner, seed
│   │   ├── lib/        pricing, validation (zod), errors
│   │   ├── services/   products, orders (the business logic)
│   │   └── routes/     HTTP layer
│   └── tests/          unit + integration tests (real PostgreSQL)
├── frontend/           React app
│   ├── src/
│   └── tests/
├── docker-compose.yml  local PostgreSQL
└── render.yaml         one-click deploy to Render
```

## Requirements covered

| Requirement | Where |
|---|---|
| Browse a product catalog | `GET /api/products`, `ShopPage` |
| Add / remove items, update quantities | `cartReducer.ts` (kept in `localStorage`), `CartPanel` |
| Subtotal and total | `lib/pricing.ts` on both sides; the **server's** numbers are the ones that count |
| Create an order | `POST /api/orders`, `CheckoutPage` |
| Persist orders and order items | tables `orders`, `order_items`, `order_status_history` |
| *Bonus:* inventory, no overselling | `products.stock` + row locks + `CHECK (stock >= 0)` |
| *Bonus:* order statuses | `pending → paid → shipped → delivered`, `cancelled` (puts stock back) |
| *Bonus:* concurrent purchases | `SELECT … FOR UPDATE` in a fixed order; tested with 20 parallel buyers |
| *Bonus:* transactions | one transaction per order and per status change |
| *Bonus:* prices validated on the server | the client sends only `productId` and `quantity` |
| *Extra:* idempotent order creation | `Idempotency-Key` header, so a double click or retry creates one order |

## Run it locally

You need **Node.js 22.12+** and **PostgreSQL**.

### 1. Start PostgreSQL

**Option A: Docker (recommended)**

```bash
docker compose up -d --wait
```

This starts PostgreSQL 17 on `localhost:5432` (user `postgres`, password `postgres`) with two databases, `checkout` and `checkout_test`.

**Option B: a local PostgreSQL** (Postgres.app, Homebrew, …)

```bash
createdb checkout
createdb checkout_test
```

Then set `DATABASE_URL` and `TEST_DATABASE_URL` in `backend/.env` to match your user. For example, with Postgres.app: `postgres://YOUR_MAC_USER@localhost:5432/checkout`.

### 2. Backend

```bash
cd backend
cp .env.example .env        # defaults match docker-compose
npm install
npm run migrate             # creates the tables
npm run seed                # adds 8 sample products
npm run dev                 # http://localhost:4000/api/products
```

### 3. Frontend (in a second terminal)

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

In development, Vite forwards `/api` to `http://localhost:4000`, so no extra configuration is needed.

## Tests

```bash
cd backend && npm test      # 28 tests: pricing + API integration tests against a real PostgreSQL
cd frontend && npm test     # 11 tests: cart reducer, pricing, ProductCard component
```

The backend tests use `TEST_DATABASE_URL`, `postgres://postgres:postgres@localhost:5432/checkout_test` by default. They **wipe that database** on each run, and they refuse to run if the database name doesn't contain `test`.

What the integration tests check:

- an order saves its items, takes the stock, and uses database prices; prices sent by the client are ignored
- free shipping threshold; the same product sent twice is merged into one line
- validation errors (quantity 0 or over 99, empty cart, bad email, broken JSON) and unknown products
- buying more than is in stock fails with `409` and changes **nothing**; a multi-item order rolls back completely if one line fails
- **20 concurrent requests for the last 5 units: exactly 5 succeed, 15 get `409`, stock ends at 0**
- concurrent orders that lock the same products in opposite order complete without deadlocks
- the same `Idempotency-Key`, sent again or 5 times in parallel, creates exactly one order and takes stock once
- status transitions, invalid transitions (`409`), status history, and cancelling that restores stock exactly once

CI (`.github/workflows/ci.yml`) runs typecheck, tests and build for both apps on every push, with a PostgreSQL service.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | health check (also pings the database) |
| GET | `/api/products` | active products with price and stock |
| GET | `/api/products/:id` | one product |
| POST | `/api/cart/quote` | `{ items: [{ productId, quantity }] }` → server prices, totals and stock problems; reserves nothing |
| POST | `/api/orders` | `{ customer: { name, email }, items: [...] }`, optional `Idempotency-Key` header → `201` with the order (`200` if the key was already used) |
| GET | `/api/orders` | latest orders (short form) |
| GET | `/api/orders/:id` | one order with items |
| PATCH | `/api/orders/:id/status` | `{ status }`, following the allowed transitions |

Every error has the same shape:

```json
{ "error": { "code": "insufficient_stock", "message": "…", "details": { "items": [{ "productId": 5, "requested": 6, "available": 5 }] } } }
```

The error codes and their status:

| Code | Status |
|---|---|
| `validation_error` | 400 |
| `invalid_json` | 400 |
| `not_found` | 404 |
| `insufficient_stock` | 409 |
| `invalid_status_transition` | 409 |
| `unknown_product` | 422 |
| `internal_error` | 500 |

## Design decisions

**Money is integer cents.** Prices, line totals and order totals are stored and computed as integers (`price_cents`). This avoids floating-point errors such as `0.1 + 0.2`. Formatting happens only in the UI.

**The server decides the price.** The client sends only product ids and quantities. The order is priced from the database inside the same transaction that takes the stock, so a manipulated request cannot change what is charged. The cart and checkout show the server's quote (`/cart/quote`). The client-side estimate is only for the cart preview.

**Order items keep a copy of the name and price.** `order_items.product_name` and `unit_price_cents` are copied at purchase time, so later price changes don't rewrite past orders. `CHECK` constraints keep `line_total = unit_price × quantity` and `total = subtotal + shipping` consistent.

**Concurrency: pessimistic row locks.** `createOrder` runs in one transaction:

1. `SELECT … FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE` locks the rows. A second buyer of the same product waits here until the first transaction commits, and then reads the *updated* stock. This avoids the classic "both read stock = 1, both sell it" race.
2. It checks stock for every line. If any line is short, it throws `insufficient_stock` and rolls back, so nothing is taken.
3. It decreases stock, inserts the order, its items and the first history row, and commits.

Rows are always locked **in id order**, so two orders that share products can't deadlock. `updateOrderStatus` (cancel → restock) locks the products in the same order. As a last line of defence, `CHECK (stock >= 0)` makes it impossible to store negative stock.

I chose this over optimistic locking or a single conditional `UPDATE … WHERE stock >= qty` because an order touches several products and has to be all or nothing. Locking first gives a clear answer for every line and keeps the code simple. Contention is per product row, so unrelated orders don't wait for each other.

**Idempotency.** The checkout page creates an `Idempotency-Key` (a UUID) per checkout attempt. The column has a `UNIQUE` constraint. If two requests with the same key run at the same time, the second hits the constraint, its transaction rolls back, and it returns the order the first one created.

**Statuses as a small state machine.** The `order_status` enum plus a `TRANSITIONS` map: `pending → paid | cancelled`, `paid → shipped | cancelled`, `shipped → delivered`. Each change locks the order row and is recorded in `order_status_history`. Cancelling returns the items to stock in the same transaction, and a cancelled order can't be cancelled again, so stock is never restored twice.

**Migrations.** `backend/migrations/*.sql` are applied in name order by a small runner (`src/db/migrate.ts`). Each file runs in its own transaction and is recorded in `schema_migrations`, so running it again is safe. I used plain SQL rather than an ORM so that the schema, the constraints and the locking are visible.

**Validation.** All input is validated with zod at the HTTP boundary: positive integer ids, quantity from 1 to 99, at most 50 lines, a valid email. Express 5 forwards errors from async handlers to a single error middleware.

## Deploy (Vercel)

`vercel.json` deploys both apps as one Vercel project with two services and one domain:

- `/api/*` → `mini-checkout-api` (the Express app, `backend/src/index.ts`, as a serverless function)
- everything else → `mini-checkout-web` (the Vite build)

Because the website and the API share a domain, the frontend calls `/api` directly, with no CORS and no API URL to configure.

1. Vercel → **Add New → Project** → import the repository.
2. **Storage → Create Database → Neon (Postgres)** → connect it to the project. This sets `DATABASE_URL`.
3. **Redeploy.** The API build runs the migrations and adds the sample products. This step is skipped while `DATABASE_URL` is missing.

## Deploy (Render, alternative)

`render.yaml` is a Render Blueprint. In Render: **New → Blueprint** → pick this repository. It creates:

- `mini-checkout-db`: PostgreSQL (free plan; Render deletes free databases after 30 days)
- `mini-checkout-api`: the backend. `DATABASE_URL` is wired automatically. Each start runs migrations and adds the sample products if they are missing.
- `mini-checkout-web`: the frontend as a static site. `VITE_API_URL` points to the API automatically.

Optional: set `CORS_ORIGIN` on the API to the website address to allow only that origin. When it's not set, any origin is allowed, which is fine because the API uses no cookies.

The free API instance sleeps when idle, so the first request after a while can take about a minute.

## Not included (and what I would add next)

- **Payments:** orders stop at `pending`. Next would be a payment provider webhook that moves the order to `paid`.
- **Authentication:** there are no accounts. `PATCH /orders/:id/status` and `GET /orders` would be admin-only in a real shop.
- **Stock reservation during payment:** stock is taken when the order is placed. With real payments I would reserve stock with an expiry and release it when payment fails.
- Pagination and search for products and orders, product images, rate limiting, and structured logging.
