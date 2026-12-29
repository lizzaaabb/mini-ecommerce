/**
 * All money is integer cents. The server is the only place where an order's totals are decided;
 * the client only shows an estimate and the server's answer.
 */
export const FREE_SHIPPING_FROM_CENTS = 5000; // free shipping for subtotals of 50.00 and more
export const SHIPPING_CENTS = 499;

export interface PricedLine {
  unitPriceCents: number;
  quantity: number;
}

export function lineTotal(line: PricedLine): number {
  return line.unitPriceCents * line.quantity;
}

export function shippingFor(subtotalCents: number): number {
  return subtotalCents === 0 || subtotalCents >= FREE_SHIPPING_FROM_CENTS ? 0 : SHIPPING_CENTS;
}

export function totals(lines: PricedLine[]) {
  const subtotalCents = lines.reduce((sum, l) => sum + lineTotal(l), 0);
  const shippingCents = shippingFor(subtotalCents);
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}
