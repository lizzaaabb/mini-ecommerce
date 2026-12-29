import { describe, expect, it } from "vitest";
import { estimate, SHIPPING_CENTS } from "../src/lib/pricing";
import { formatCents } from "../src/lib/money";

describe("cart estimate", () => {
  it("adds shipping under 50.00 and ships free from 50.00", () => {
    expect(estimate([{ priceCents: 1800, quantity: 1 }])).toEqual({ subtotalCents: 1800, shippingCents: SHIPPING_CENTS, totalCents: 1800 + SHIPPING_CENTS });
    expect(estimate([{ priceCents: 2500, quantity: 2 }]).shippingCents).toBe(0);
    expect(estimate([]).totalCents).toBe(0);
  });
  it("formats cents as money", () => {
    expect(formatCents(1800)).toBe("$18.00");
    expect(formatCents(5)).toBe("$0.05");
  });
});
