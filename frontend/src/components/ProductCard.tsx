import type { Product } from "../api";
import { formatCents } from "../lib/money";

const HUES = [12, 160, 210, 265, 330, 40, 190, 290];

export function ProductArt({ product }: { product: Pick<Product, "id" | "name" | "imageUrl"> }) {
  if (product.imageUrl) return <img className="art" src={product.imageUrl} alt="" />;
  const hue = HUES[product.id % HUES.length];
  const initials = product.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="art" style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 92%), hsl(${(hue! + 40) % 360} 60% 82%))` }} aria-hidden="true">
      <span>{initials}</span>
    </div>
  );
}

interface Props {
  product: Product;
  inCart: number;
  onAdd: () => void;
}

export default function ProductCard({ product, inCart, onAdd }: Props) {
  const soldOut = product.stock === 0;
  const maxed = !soldOut && inCart >= product.stock;
  return (
    <article className="card">
      <ProductArt product={product} />
      <div className="card-body">
        <div className="card-head">
          <h3>{product.name}</h3>
          <span className="price">{formatCents(product.priceCents)}</span>
        </div>
        <p className="muted">{product.description}</p>
        <div className="card-foot">
          <span className={`stock ${soldOut ? "out" : product.stock <= 5 ? "low" : ""}`}>
            {soldOut ? "Sold out" : product.stock <= 5 ? `Only ${product.stock} left` : "In stock"}
          </span>
          <button className="btn" onClick={onAdd} disabled={soldOut || maxed}>
            {soldOut ? "Sold out" : maxed ? "All in cart" : inCart ? `Add · ${inCart} in cart` : "Add to cart"}
          </button>
        </div>
      </div>
    </article>
  );
}
