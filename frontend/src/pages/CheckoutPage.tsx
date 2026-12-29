import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, type Product, type Quote, type StockProblem } from "../api";
import { useCart } from "../cart/CartContext";
import { formatCents } from "../lib/money";
import { go } from "../lib/router";

interface Props {
  products: Product[] | null;
  onStockChanged: () => void;
}

const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export default function CheckoutPage({ onStockChanged }: Props) {
  const { lines, dispatch } = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // one key per checkout attempt: if the request is retried (double click, flaky network),
  // the server returns the same order instead of creating a second one
  const idempotencyKey = useRef(newKey());

  const cartKey = JSON.stringify(lines);
  useEffect(() => {
    if (!lines.length) { setQuote(null); return; }
    let live = true;
    setQuoteError(null);
    api.quote(lines).then((q) => live && setQuote(q)).catch((e: Error) => live && setQuoteError(e.message));
    return () => { live = false; };
  }, [cartKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!lines.length) {
    return (
      <div className="narrow center">
        <h1>Checkout</h1>
        <p className="muted">Your cart is empty.</p>
        <a className="btn" href="#/">Back to the shop</a>
      </div>
    );
  }

  const problems: StockProblem[] = quote?.problems ?? [];
  const fixQuantities = () => {
    problems.forEach((p) =>
      p.available > 0
        ? dispatch({ type: "setQuantity", productId: p.productId, quantity: p.available })
        : dispatch({ type: "remove", productId: p.productId }),
    );
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Please enter your name";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) errs.email = "Please enter a valid email";
    setFieldErrors(errs);
    if (Object.keys(errs).length || placing) return;
    setPlacing(true);
    setError(null);
    try {
      const order = await api.placeOrder({ customer: { name, email }, items: lines }, idempotencyKey.current);
      dispatch({ type: "clear" });
      idempotencyKey.current = newKey();
      onStockChanged();
      go(`/orders/${order.id}`);
    } catch (err) {
      const e = err as ApiError;
      if (e.code === "insufficient_stock") {
        // someone bought it first: show the new availability
        setError("Some items just sold out or have fewer units left. Please review your cart.");
        idempotencyKey.current = newKey();
        api.quote(lines).then(setQuote).catch(() => {});
        onStockChanged();
      } else if (e.code === "validation_error") {
        setError("Please check the form.");
      } else {
        setError(e.message);
      }
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="checkout">
      <form className="panel" onSubmit={submit} noValidate>
        <h1>Checkout</h1>
        <label className="field">
          <span>Full name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!fieldErrors.name} />
          {fieldErrors.name && <em>{fieldErrors.name}</em>}
        </label>
        <label className="field">
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!fieldErrors.email} />
          {fieldErrors.email && <em>{fieldErrors.email}</em>}
        </label>
        {error && <div className="notice error" role="alert">{error}</div>}
        <button className="btn btn-block" disabled={placing || !quote || problems.length > 0}>
          {placing ? "Placing order…" : quote ? `Place order · ${formatCents(quote.totalCents)}` : "Place order"}
        </button>
        <p className="muted small">No payment is taken in this demo. The order is saved with status “pending”.</p>
      </form>

      <section className="panel summary" aria-labelledby="summary-title">
        <h2 id="summary-title">Order summary</h2>
        {quoteError && <div className="notice error">{quoteError}</div>}
        {!quote && !quoteError && <p className="muted">Checking prices and stock…</p>}
        {quote && (
          <>
            {problems.length > 0 && (
              <div className="notice warn" role="alert">
                <ul>
                  {problems.map((p) => (
                    <li key={p.productId}>
                      {p.available === 0 ? `${p.name} is sold out.` : `Only ${p.available} × ${p.name} available (you have ${p.requested}).`}
                    </li>
                  ))}
                </ul>
                <button type="button" className="btn btn-small" onClick={fixQuantities}>Update my cart</button>
              </div>
            )}
            <ul className="lines compact">
              {quote.items.map((i) => (
                <li key={i.productId}>
                  <span>{i.quantity} × {i.productName}</span>
                  <span>{formatCents(i.lineTotalCents)}</span>
                </li>
              ))}
            </ul>
            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{formatCents(quote.subtotalCents)}</dd></div>
              <div><dt>Shipping</dt><dd>{quote.shippingCents ? formatCents(quote.shippingCents) : "Free"}</dd></div>
              <div className="grand"><dt>Total</dt><dd>{formatCents(quote.totalCents)}</dd></div>
            </dl>
            <p className="muted small">Prices and totals are calculated by the server.</p>
          </>
        )}
        <a href="#/" className="link-btn">← Keep shopping</a>
      </section>
    </div>
  );
}
