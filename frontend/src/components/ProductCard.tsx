import type { Product } from "../api";
import { formatCents } from "../lib/money";
import ProductArt from "./ProductArt";
import { BagIcon } from "./Icons";

interface Props {
  product: Product;
  inCart: number;
  onAdd: () => void;
}

export default function ProductCard({ product, inCart, onAdd }: Props) {
  const soldOut = product.stock === 0;
  const maxed = !soldOut && inCart >= product.stock;
  const low = !soldOut && product.stock <= 5;
  return (
    <article className={`card${soldOut ? " is-out" : ""}`}>
      <div className="card-media">
        <ProductArt product={product} />
        <span className={`chip ${soldOut ? "chip-out" : low ? "chip-low" : "chip-ok"}`}>
          {soldOut ? "Sold out" : low ? `Only ${product.stock} left` : "In stock"}
        </span>
        {inCart > 0 && <span className="in-cart" aria-label={`${inCart} in cart`}>{inCart}</span>}
      </div>
      <div className="card-body">
        <h3>{product.name}</h3>
        <p className="desc">{product.description}</p>
        <div className="card-foot">
          <span className="price">{formatCents(product.priceCents)}</span>
          <button className="btn btn-add" onClick={onAdd} disabled={soldOut || maxed}>
            {!soldOut && !maxed && <BagIcon size={17} />}
            <span>{soldOut ? "Sold out" : maxed ? "All in cart" : "Add to cart"}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
