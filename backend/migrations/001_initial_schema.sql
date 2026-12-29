-- Products, orders and order items.
-- Money is stored as integer cents to avoid floating point rounding errors.

CREATE TABLE products (
  id           SERIAL PRIMARY KEY,
  sku          TEXT        NOT NULL UNIQUE,
  name         TEXT        NOT NULL,
  description  TEXT        NOT NULL DEFAULT '',
  image_url    TEXT,
  price_cents  INTEGER     NOT NULL CHECK (price_cents >= 0),
  stock        INTEGER     NOT NULL CHECK (stock >= 0),   -- the database itself refuses negative stock
  is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TYPE order_status AS ENUM ('pending', 'paid', 'shipped', 'delivered', 'cancelled');

CREATE TABLE orders (
  id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  status           order_status NOT NULL DEFAULT 'pending',
  customer_name    TEXT         NOT NULL,
  customer_email   TEXT         NOT NULL,
  subtotal_cents   INTEGER      NOT NULL CHECK (subtotal_cents >= 0),
  shipping_cents   INTEGER      NOT NULL CHECK (shipping_cents >= 0),
  total_cents      INTEGER      NOT NULL CHECK (total_cents >= 0),
  -- sent by the client once per checkout attempt; a retried request returns the same order
  idempotency_key  TEXT         UNIQUE,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CHECK (total_cents = subtotal_cents + shipping_cents)
);
CREATE INDEX orders_created_at_idx ON orders (created_at DESC);

CREATE TABLE order_items (
  id                SERIAL  PRIMARY KEY,
  order_id          UUID    NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id        INTEGER NOT NULL REFERENCES products(id),
  -- name and price are copied at purchase time, so later product changes don't rewrite history
  product_name      TEXT    NOT NULL,
  unit_price_cents  INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  quantity          INTEGER NOT NULL CHECK (quantity > 0),
  line_total_cents  INTEGER NOT NULL CHECK (line_total_cents = unit_price_cents * quantity),
  UNIQUE (order_id, product_id)
);
CREATE INDEX order_items_order_id_idx ON order_items (order_id);

CREATE TABLE order_status_history (
  id           SERIAL       PRIMARY KEY,
  order_id     UUID         NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status  order_status,
  to_status    order_status NOT NULL,
  changed_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX order_status_history_order_id_idx ON order_status_history (order_id);
