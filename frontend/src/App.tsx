import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Product } from "./api";
import { useRoute } from "./lib/router";
import { useCart } from "./cart/CartContext";
import ShopPage from "./pages/ShopPage";
import CheckoutPage from "./pages/CheckoutPage";
import OrderPage from "./pages/OrderPage";
import CartPanel from "./components/CartPanel";
import Drawer from "./components/Drawer";
import Toast from "./components/Toast";
import { BagIcon } from "./components/Icons";

export default function App() {
  const route = useRoute();
  const { count } = useCart();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const loadProducts = useCallback(() => {
    setError(null);
    return api.products().then(setProducts).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { loadProducts(); }, [loadProducts]);
  useEffect(() => { setCartOpen(false); }, [route]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);
  const closeCart = useCallback(() => setCartOpen(false), []);

  return (
    <div className="app">
      <header className="topbar">
        <a href="#/" className="brand"><span className="logo"><BagIcon size={18} /></span><span>mini<span className="grad">shop</span></span></a>
        <button className="cart-pill" onClick={() => setCartOpen(true)} aria-label={`Open cart, ${count} items`}>
          <BagIcon size={18} />
          <span className="cart-label">Cart</span>
          <span className={`badge${count ? " on" : ""}`}>{count}</span>
        </button>
      </header>

      <main className="page">
        {error && (
          <div className="notice error" role="alert">
            {error} <button className="btn btn-small" onClick={loadProducts}>Retry</button>
          </div>
        )}
        {route.name === "shop" && <ShopPage products={products} notify={notify} openCart={() => setCartOpen(true)} />}
        {route.name === "checkout" && <CheckoutPage products={products} onStockChanged={loadProducts} />}
        {route.name === "order" && <OrderPage id={route.id} />}
      </main>

      <footer className="footer muted small">Demo shop · React + Express + PostgreSQL · no real payments</footer>

      <Drawer open={cartOpen} onClose={closeCart} title="Your cart">
        <CartPanel products={products ?? []} onCheckout={closeCart} />
      </Drawer>
      <Toast message={toast} />
    </div>
  );
}
