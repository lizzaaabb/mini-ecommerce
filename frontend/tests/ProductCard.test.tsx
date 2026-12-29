import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductCard from "../src/components/ProductCard";

const product = { id: 1, sku: "MUG", name: "Mug", description: "A mug", imageUrl: null, priceCents: 1800, stock: 3 };
afterEach(cleanup);

describe("ProductCard", () => {
  it("shows price and low stock, and adds to the cart", async () => {
    const onAdd = vi.fn();
    render(<ProductCard product={product} inCart={0} onAdd={onAdd} />);
    expect(screen.getByText("$18.00")).toBeTruthy();
    expect(screen.getByText("Only 3 left")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it("can't add more than the stock", () => {
    render(<ProductCard product={product} inCart={3} onAdd={() => {}} />);
    expect((screen.getByRole("button", { name: "All in cart" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("disables sold-out products", () => {
    render(<ProductCard product={{ ...product, stock: 0 }} inCart={0} onAdd={() => {}} />);
    expect((screen.getByRole("button", { name: "Sold out" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
