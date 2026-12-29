import type { Product } from "../api";
import { useCart } from "../cart/CartContext";
import { formatCents } from "../lib/money";
import { estimate, FREE_SHIPPING_FROM_CENTS } from "../lib/pricing";
import QuantityStepper from "./QuantityStepper";
import ProductArt from "./ProductArt";
import { ArrowIcon, BagIcon, TrashIcon } from "./Icons";

interface Props {
  products: Product[];
  onCheckout?: () => void; // e.g. close the drawer
}

export default function CartPanel({ products, onCheckout }: Props) {
  const { lines, dispatch, count } = useCart();
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = lines.flatMap((line) => {
    const product = byId.get(line.productId);
    return product ? [{ line, product }] : [];
  });
  const t = estimate(rows.map((r) => ({ priceCents: r.product.priceCents, quantity: r.line.quantity })));
  const missing = FREE_SHIPPING_FROM_CENTS - t.subtotalCents;
  const progress = Math.min(100, Math.round((t.subtotalCents / FREE_SHIPPING_FROM_CENTS) * 100));

  if (rows.length === 0) {
    return (
      <div className="cart-empty">
        <span className="empty-icon"><BagIcon size={26} /></span>
        <b>Your cart is empty</b>
        <p className="muted small">Add something you like and it will show up here.</p>
      </div>
    );
  }

  return (
    <div className="cart-content">
      <div className="ship-progress" aria-live="polite">
        <p className="small">
          {missing > 0 ? <>You're <b>{formatCents(missing)}</b> away from free shipping</> : <>You've unlocked <b>free shipping</b> 🎉</>}
        </p>
        <div className="bar"><span style={{ width: `${progress}%` }} /></div>
      </div>

      <ul className="lines">
        {rows.map(({ line, product }) => (
          <li key={product.id}>
            <ProductArt product={product} size="thumb" />
            <div className="line-main">
              <div className="line-top">
                <b>{product.name}</b>
                <span className="line-total">{formatCents(product.priceCents * line.quantity)}</span>
              </div>
              <span className="muted small">{formatCents(product.priceCents)} each</span>
              {line.quantity > product.stock && <span className="warn small">Only {product.stock} available</span>}
              <div className="line-actions">
                <QuantityStepper
                  label={product.name}
                  value={line.quantity}
                  max={Math.max(product.stock, 1)}
                  onChange={(q) => dispatch({ type: "setQuantity", productId: product.id, quantity: q, max: product.stock })}
                />
                <button className="icon-btn" onClick={() => dispatch({ type: "remove", productId: product.id })} aria-label={`Remove ${product.name}`}>
                  <TrashIcon />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <dl className="totals">
        <div><dt>Subtotal · {count} {count === 1 ? "item" : "items"}</dt><dd>{formatCents(t.subtotalCents)}</dd></div>
        <div><dt>Shipping</dt><dd>{t.shippingCents ? formatCents(t.shippingCents) : "Free"}</dd></div>
        <div className="grand"><dt>Total</dt><dd>{formatCents(t.totalCents)}</dd></div>
      </dl>
      <a className="btn btn-block" href="#/checkout" onClick={onCheckout}>
        Checkout <ArrowIcon />
      </a>
    </div>
  );
}
