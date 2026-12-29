import type { Product } from "../api";
import { useCart } from "../cart/CartContext";
import ProductCard from "../components/ProductCard";
import CartPanel from "../components/CartPanel";
import { estimate, FREE_SHIPPING_FROM_CENTS } from "../lib/pricing";
import { formatCents } from "../lib/money";
import { ArrowIcon, ReturnIcon, ShieldIcon, TruckIcon } from "../components/Icons";

interface Props {
  products: Product[] | null;
  notify: (msg: string) => void;
  openCart: () => void;
}

export default function ShopPage({ products, notify, openCart }: Props) {
  const { lines, dispatch, count } = useCart();
  const inCart = (id: number) => lines.find((l) => l.productId === id)?.quantity ?? 0;
  const total = products
    ? estimate(lines.map((l) => ({ priceCents: products.find((p) => p.id === l.productId)?.priceCents ?? 0, quantity: l.quantity }))).totalCents
    : 0;

  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">New season essentials</span>
          <h1>Small things, <span className="grad">made well.</span></h1>
          <p className="muted">A short list of everyday goods. Free shipping on orders over {formatCents(FREE_SHIPPING_FROM_CENTS)}.</p>
        </div>
        <ul className="perks">
          <li><TruckIcon /> Free shipping over {formatCents(FREE_SHIPPING_FROM_CENTS)}</li>
          <li><ReturnIcon /> 30-day returns</li>
          <li><ShieldIcon /> Secure checkout</li>
        </ul>
      </section>

      <div className="shop">
        <section aria-labelledby="catalog-title">
          <div className="section-head">
            <h2 id="catalog-title">All products</h2>
            {products && <span className="muted small">{products.length} items</span>}
          </div>
          <div className="grid">
            {!products
              ? Array.from({ length: 6 }, (_, i) => <div key={i} className="card skeleton" aria-hidden="true"><div className="sk-media" /><div className="sk-line" /><div className="sk-line short" /></div>)
              : products.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    inCart={inCart(p.id)}
                    onAdd={() => { dispatch({ type: "add", productId: p.id, max: p.stock }); notify(`${p.name} added to your cart`); }}
                  />
                ))}
          </div>
        </section>

        <aside className="cart-side" aria-labelledby="cart-title">
          <h2 id="cart-title">Your cart</h2>
          <CartPanel products={products ?? []} />
        </aside>
      </div>

      {count > 0 && (
        // phones: the cart is a drawer, so keep the total and the way to it always in reach
        <div className="mobile-bar">
          <button onClick={openCart}>
            <span className="badge on">{count}</span>
            <span>View cart · <b>{formatCents(total)}</b></span>
          </button>
          <a className="btn" href="#/checkout">Checkout <ArrowIcon /></a>
        </div>
      )}
    </>
  );
}
