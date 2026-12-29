import { describe, expect, it } from "vitest";
import { cartReducer, MAX_QTY, parseSavedCart } from "../src/cart/cartReducer";

describe("cartReducer", () => {
  it("adds a new product and increases the quantity of an existing one", () => {
    let s = cartReducer([], { type: "add", productId: 1 });
    s = cartReducer(s, { type: "add", productId: 2, quantity: 2 });
    s = cartReducer(s, { type: "add", productId: 1 });
    expect(s).toEqual([{ productId: 1, quantity: 2 }, { productId: 2, quantity: 2 }]);
  });

  it("never adds more than the stock allows", () => {
    let s = cartReducer([], { type: "add", productId: 1, quantity: 2, max: 3 });
    s = cartReducer(s, { type: "add", productId: 1, quantity: 5, max: 3 });
    expect(s).toEqual([{ productId: 1, quantity: 3 }]);
  });

  it("ignores adding a sold-out product", () => {
    expect(cartReducer([], { type: "add", productId: 1, max: 0 })).toEqual([]);
  });

  it("updates quantity, capped by stock and the global maximum", () => {
    const s = [{ productId: 1, quantity: 1 }];
    expect(cartReducer(s, { type: "setQuantity", productId: 1, quantity: 4, max: 10 })).toEqual([{ productId: 1, quantity: 4 }]);
    expect(cartReducer(s, { type: "setQuantity", productId: 1, quantity: 50, max: 10 })).toEqual([{ productId: 1, quantity: 10 }]);
    expect(cartReducer(s, { type: "setQuantity", productId: 1, quantity: 500 })).toEqual([{ productId: 1, quantity: MAX_QTY }]);
  });

  it("removes a line when the quantity goes to 0, and on remove", () => {
    const s = [{ productId: 1, quantity: 1 }, { productId: 2, quantity: 1 }];
    expect(cartReducer(s, { type: "setQuantity", productId: 1, quantity: 0 })).toEqual([{ productId: 2, quantity: 1 }]);
    expect(cartReducer(s, { type: "remove", productId: 2 })).toEqual([{ productId: 1, quantity: 1 }]);
    expect(cartReducer(s, { type: "clear" })).toEqual([]);
  });

  it("reads a saved cart safely", () => {
    expect(parseSavedCart('[{"productId":1,"quantity":2},{"productId":"x","quantity":1},{"productId":3,"quantity":0}]')).toEqual([{ productId: 1, quantity: 2 }]);
    expect(parseSavedCart("not json")).toEqual([]);
    expect(parseSavedCart(null)).toEqual([]);
  });
});
