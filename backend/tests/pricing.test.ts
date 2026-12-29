import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM_CENTS, SHIPPING_CENTS, shippingFor, totals } from "../src/lib/pricing.js";

describe("pricing", () => {
  it("adds up line totals in cents", () => {
    expect(totals([{ unitPriceCents: 1800, quantity: 2 }, { unitPriceCents: 1450, quantity: 1 }])).toEqual({
      subtotalCents: 5050, shippingCents: 0, totalCents: 5050,
    });
  });

  it("charges shipping below the free-shipping threshold", () => {
    expect(totals([{ unitPriceCents: 1800, quantity: 1 }])).toEqual({
      subtotalCents: 1800, shippingCents: SHIPPING_CENTS, totalCents: 1800 + SHIPPING_CENTS,
    });
  });

  it("ships free exactly at the threshold and for an empty cart", () => {
    expect(shippingFor(FREE_SHIPPING_FROM_CENTS)).toBe(0);
    expect(shippingFor(FREE_SHIPPING_FROM_CENTS - 1)).toBe(SHIPPING_CENTS);
    expect(shippingFor(0)).toBe(0);
  });

  it("never uses floating point (0.1 + 0.2 problem)", () => {
    expect(totals([{ unitPriceCents: 10, quantity: 1 }, { unitPriceCents: 20, quantity: 1 }]).subtotalCents).toBe(30);
  });
});
