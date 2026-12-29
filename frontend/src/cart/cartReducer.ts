/** The cart lives in the browser (and localStorage). It only holds product ids and quantities;
 *  prices are always read from the product list / the server. */
export const MAX_QTY = 99;

export interface CartLine { productId: number; quantity: number }
export type CartState = CartLine[];

export type CartAction =
  | { type: "add"; productId: number; quantity?: number; max?: number }
  | { type: "setQuantity"; productId: number; quantity: number; max?: number }
  | { type: "remove"; productId: number }
  | { type: "clear" };

const clamp = (q: number, max = MAX_QTY) => Math.max(0, Math.min(Math.floor(q), max, MAX_QTY));

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "add": {
      const existing = state.find((l) => l.productId === action.productId);
      const next = clamp((existing?.quantity ?? 0) + (action.quantity ?? 1), action.max);
      if (next === 0) return state;
      return existing
        ? state.map((l) => (l.productId === action.productId ? { ...l, quantity: next } : l))
        : [...state, { productId: action.productId, quantity: next }];
    }
    case "setQuantity": {
      const q = clamp(action.quantity, action.max);
      return q === 0
        ? state.filter((l) => l.productId !== action.productId)
        : state.map((l) => (l.productId === action.productId ? { ...l, quantity: q } : l));
    }
    case "remove":
      return state.filter((l) => l.productId !== action.productId);
    case "clear":
      return [];
  }
}

/** Reads a saved cart, ignoring anything malformed. */
export function parseSavedCart(raw: string | null): CartState {
  try {
    const v = JSON.parse(raw ?? "[]");
    if (!Array.isArray(v)) return [];
    return v
      .filter((l) => Number.isInteger(l?.productId) && Number.isInteger(l?.quantity) && l.quantity > 0)
      .map((l) => ({ productId: l.productId, quantity: clamp(l.quantity) }));
  } catch {
    return [];
  }
}
