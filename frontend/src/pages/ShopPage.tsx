import type { Product } from "../api";
import { useCart } from "../cart/CartContext";
import ProductCard from "../components/ProductCard";
import CartPanel from "../components/CartPanel";
import { estimate } from "../lib/pricing";
import { formatCents } from "../lib/money";

export default function ShopPage({ products }: { products: Product[] | null }) {
  const { lines, dispatch, count } = useCart();
  if (!products) return <p className="muted center">Loading products…</p>;
  const total = estimate(lines.map((l) => ({ priceCents: products.find((p) => p.id === l.productId)?.priceCents ?? 0, quantity: l.quantity }))).totalCents;
  const inCart = (id: number) => lines.find((l) => l.productId === id)?.quantity ?? 0;
  return (
    <div className="shop">
      <section aria-labelledby="catalog-title">
        <h1 id="catalog-title">Shop</h1>
        <div className="grid">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} inCart={inCart(p.id)} onAdd={() => dispatch({ type: "add", productId: p.id, max: p.stock })} />
          ))}
        </div>
      </section>
      <div id="cart"><CartPanel products={products} /></div>
      {count > 0 && (
        // phones: the cart is below the products, so keep the total and checkout in reach
        <div className="mobile-bar">
          <a href="#cart" onClick={(e) => { e.preventDefault(); document.getElementById("cart")?.scrollIntoView({ behavior: "smooth" }); }}>
            {count} {count === 1 ? "item" : "items"} · <b>{formatCents(total)}</b>
          </a>
          <a className="btn" href="#/checkout">Checkout</a>
        </div>
      )}
    </div>
  );
}
