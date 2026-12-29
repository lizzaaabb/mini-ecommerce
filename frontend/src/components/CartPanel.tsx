import type { Product } from "../api";
import { useCart } from "../cart/CartContext";
import { formatCents } from "../lib/money";
import { estimate, FREE_SHIPPING_FROM_CENTS } from "../lib/pricing";
import QuantityStepper from "./QuantityStepper";

export default function CartPanel({ products }: { products: Product[] }) {
  const { lines, dispatch } = useCart();
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = lines.map((l) => ({ line: l, product: byId.get(l.productId) })).filter((r) => r.product) as { line: { productId: number; quantity: number }; product: Product }[];
  const t = estimate(rows.map((r) => ({ priceCents: r.product.priceCents, quantity: r.line.quantity })));
  const missing = FREE_SHIPPING_FROM_CENTS - t.subtotalCents;

  return (
    <aside className="cart" aria-labelledby="cart-title">
      <h2 id="cart-title">Your cart</h2>
      {rows.length === 0 ? (
        <p className="muted">Your cart is empty. Add something you like.</p>
      ) : (
        <>
          <ul className="lines">
            {rows.map(({ line, product }) => (
              <li key={product.id}>
                <div className="line-main">
                  <b>{product.name}</b>
                  <span className="muted small">{formatCents(product.priceCents)} each</span>
                  {line.quantity > product.stock && (
                    <span className="warn small">Only {product.stock} available</span>
                  )}
                </div>
                <QuantityStepper
                  label={product.name}
                  value={line.quantity}
                  max={Math.max(product.stock, 1)}
                  onChange={(q) => dispatch({ type: "setQuantity", productId: product.id, quantity: q, max: product.stock })}
                />
                <span className="line-total">{formatCents(product.priceCents * line.quantity)}</span>
                <button className="link-btn" onClick={() => dispatch({ type: "remove", productId: product.id })} aria-label={`Remove ${product.name}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <dl className="totals">
            <div><dt>Subtotal</dt><dd>{formatCents(t.subtotalCents)}</dd></div>
            <div><dt>Shipping</dt><dd>{t.shippingCents ? formatCents(t.shippingCents) : "Free"}</dd></div>
            <div className="grand"><dt>Total</dt><dd>{formatCents(t.totalCents)}</dd></div>
          </dl>
          {missing > 0 && <p className="hint">Add {formatCents(missing)} more for free shipping.</p>}
          <a className="btn btn-block" href="#/checkout">Checkout</a>
        </>
      )}
    </aside>
  );
}
