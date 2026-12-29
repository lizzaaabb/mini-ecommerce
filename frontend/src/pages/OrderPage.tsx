import { useEffect, useState } from "react";
import { api, type Order } from "../api";
import { formatCents } from "../lib/money";
import { ArrowIcon, CheckIcon } from "../components/Icons";

const STEPS: Order["status"][] = ["pending", "paid", "shipped", "delivered"];
const LABEL: Record<Order["status"], string> = {
  pending: "Placed", paid: "Paid", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled",
};

export default function OrderPage({ id }: { id: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api.order(id).then((o) => live && setOrder(o)).catch((e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, [id]);

  if (error) {
    return (
      <div className="narrow">
        <div className="panel"><h1>Order</h1><div className="notice error">{error}</div><a className="btn" href="#/">Back to the shop</a></div>
      </div>
    );
  }
  if (!order) return <div className="narrow"><div className="panel skeleton"><div className="sk-line" /><div className="sk-line short" /><div className="sk-line" /></div></div>;

  const at = STEPS.indexOf(order.status);
  return (
    <div className="narrow">
      <div className="panel order">
        <div className="success-mark" aria-hidden="true"><CheckIcon /></div>
        <h1>Thank you, {order.customer.name.split(" ")[0]}!</h1>
        <p className="muted">Your order is confirmed. We'd email the details to <b>{order.customer.email}</b>.</p>

        <div className="order-meta">
          <span className="muted small">Order number</span>
          <code>{order.id.slice(0, 8).toUpperCase()}</code>
        </div>

        {order.status === "cancelled" ? (
          <div className="notice error">This order was cancelled.</div>
        ) : (
          <ol className="timeline" aria-label="Order status">
            {STEPS.map((s, i) => (
              <li key={s} className={i <= at ? "done" : ""} aria-current={i === at ? "step" : undefined}>
                <span className="dot">{i <= at ? <CheckIcon /> : null}</span>
                <span className="small">{LABEL[s]}</span>
              </li>
            ))}
          </ol>
        )}

        <ul className="summary-lines plain">
          {order.items.map((i) => (
            <li key={i.productId}>
              <span className="grow"><b>{i.productName}</b><span className="muted small">{i.quantity} × {formatCents(i.unitPriceCents)}</span></span>
              <span>{formatCents(i.lineTotalCents)}</span>
            </li>
          ))}
        </ul>
        <dl className="totals">
          <div><dt>Subtotal</dt><dd>{formatCents(order.subtotalCents)}</dd></div>
          <div><dt>Shipping</dt><dd>{order.shippingCents ? formatCents(order.shippingCents) : "Free"}</dd></div>
          <div className="grand"><dt>Total</dt><dd>{formatCents(order.totalCents)}</dd></div>
        </dl>
        <a className="btn btn-block btn-lg" href="#/">Continue shopping <ArrowIcon /></a>
      </div>
    </div>
  );
}
