import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { cartReducer, parseSavedCart, type CartAction, type CartState } from "./cartReducer";

const KEY = "mini-checkout-cart";

interface CartValue {
  lines: CartState;
  dispatch: (a: CartAction) => void;
  count: number;
}
const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, dispatch] = useReducer(cartReducer, undefined, () => {
    try { return parseSavedCart(localStorage.getItem(KEY)); } catch { return []; }
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* storage full or blocked: cart still works in memory */ }
  }, [lines]);
  const value = useMemo(() => ({ lines, dispatch, count: lines.reduce((s, l) => s + l.quantity, 0) }), [lines]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const v = useContext(CartContext);
  if (!v) throw new Error("useCart must be used inside <CartProvider>");
  return v;
}
