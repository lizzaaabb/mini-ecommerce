export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  imageUrl: string | null;
  priceCents: number;
  stock: number;
}
export interface StockProblem { productId: number; name?: string; requested: number; available: number }
export interface Quote {
  items: { productId: number; productName: string; unitPriceCents: number; quantity: number; lineTotalCents: number; stock: number }[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  problems: StockProblem[];
}
export type OrderStatus = "pending" | "paid" | "shipped" | "delivered" | "cancelled";
export interface Order {
  id: string;
  status: OrderStatus;
  customer: { name: string; email: string };
  items: { productId: number; productName: string; unitPriceCents: number; quantity: number; lineTotalCents: number }[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
}
export interface CartLineInput { productId: number; quantity: number }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

// VITE_API_URL: the backend address in production (Render passes just the host name, so add https://)
const RAW = (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/$/, "");
const BASE = (RAW && !/^https?:\/\//.test(RAW) ? `https://${RAW}` : RAW) + "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  } catch {
    throw new ApiError(0, "network", "Can't reach the server. Check your connection and try again.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = body.error ?? {};
    throw new ApiError(res.status, e.code ?? "error", e.message ?? `Request failed (${res.status})`, e.details);
  }
  return body as T;
}

export const api = {
  products: () => request<{ products: Product[] }>("/products").then((r) => r.products),
  quote: (items: CartLineInput[]) => request<Quote>("/cart/quote", { method: "POST", body: JSON.stringify({ items }) }),
  placeOrder: (input: { customer: { name: string; email: string }; items: CartLineInput[] }, idempotencyKey: string) =>
    request<{ order: Order }>("/orders", {
      method: "POST",
      body: JSON.stringify(input),
      headers: { "Idempotency-Key": idempotencyKey },
    }).then((r) => r.order),
  order: (id: string) => request<{ order: Order }>(`/orders/${encodeURIComponent(id)}`).then((r) => r.order),
};
