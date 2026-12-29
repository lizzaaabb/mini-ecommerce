import { useCallback, useEffect, useState } from "react";
import { api, type Product } from "./api";
import { useRoute } from "./lib/router";
import { useCart } from "./cart/CartContext";
import ShopPage from "./pages/ShopPage";
import CheckoutPage from "./pages/CheckoutPage";
import OrderPage from "./pages/OrderPage";

export default function App() {
  const route = useRoute();
  const { count } = useCart();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProducts = useCallback(() => {
    setError(null);
    return api.products().then(setProducts).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { loadProducts(); }, [loadProducts]);

  return (
    <div className="app">
      <header className="topbar">
        <a href="#/" className="brand">mini<span>shop</span></a>
        <a href={count ? "#/checkout" : "#/"} className="cart-pill" aria-label={`Cart, ${count} items`}>
          Cart <span className="badge">{count}</span>
        </a>
      </header>
      <main className="page">
        {error && (
          <div className="notice error" role="alert">
            {error} <button className="btn btn-small" onClick={loadProducts}>Retry</button>
          </div>
        )}
        {route.name === "shop" && <ShopPage products={products} />}
        {route.name === "checkout" && <CheckoutPage products={products} onStockChanged={loadProducts} />}
        {route.name === "order" && <OrderPage id={route.id} />}
      </main>
    </div>
  );
}
