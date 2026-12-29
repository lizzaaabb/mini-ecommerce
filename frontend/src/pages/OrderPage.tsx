import { useEffect, useState } from "react";
import { api, type Order } from "../api";
import { formatCents } from "../lib/money";

const LABEL: Record<Order["status"], string> = {
  pending: "Pending", paid: "Paid", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled",
};

export default function OrderPage({ id }: { id: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api.order(id).then((o) => live && setOrder(o)).catch((e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, [id]);

  if (error) return <div className="narrow center"><h1>Order</h1><div className="notice error">{error}</div><a className="btn" href="#/">Back to the shop</a></div>;
  if (!order) return <p className="muted center">Loading order…</p>;

  return (
    <div className="narrow">
      <div className="panel">
        <div className="success-mark" aria-hidden="true">✓</div>
        <h1>Thank you, {order.customer.name.split(" ")[0]}!</h1>
        <p className="muted">Your order has been placed. A confirmation would be sent to {order.customer.email}.</p>
        <div className="order-meta">
          <span>Order <code>{order.id.slice(0, 8)}</code></span>
          <span className={`status status-${order.status}`}>{LABEL[order.status]}</span>
        </div>
        <ul className="lines compact">
          {order.items.map((i) => (
            <li key={i.productId}>
              <span>{i.quantity} × {i.productName}</span>
              <span>{formatCents(i.lineTotalCents)}</span>
            </li>
          ))}
        </ul>
        <dl className="totals">
          <div><dt>Subtotal</dt><dd>{formatCents(order.subtotalCents)}</dd></div>
          <div><dt>Shipping</dt><dd>{order.shippingCents ? formatCents(order.shippingCents) : "Free"}</dd></div>
          <div className="grand"><dt>Total</dt><dd>{formatCents(order.totalCents)}</dd></div>
        </dl>
        <a className="btn btn-block" href="#/">Continue shopping</a>
      </div>
    </div>
  );
}
