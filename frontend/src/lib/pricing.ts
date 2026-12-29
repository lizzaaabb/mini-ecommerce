// Same rule as backend/src/lib/pricing.ts. Used only to show an estimate in the cart;
// the order total always comes from the server.
export const FREE_SHIPPING_FROM_CENTS = 5000;
export const SHIPPING_CENTS = 499;

export function estimate(lines: { priceCents: number; quantity: number }[]) {
  const subtotalCents = lines.reduce((s, l) => s + l.priceCents * l.quantity, 0);
  const shippingCents = subtotalCents === 0 || subtotalCents >= FREE_SHIPPING_FROM_CENTS ? 0 : SHIPPING_CENTS;
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}
