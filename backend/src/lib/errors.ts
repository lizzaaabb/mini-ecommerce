/** Errors that map to a specific HTTP response. Anything else becomes a 500. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new AppError(404, "not_found", `${what} not found`);

export interface StockProblem {
  productId: number;
  name?: string;
  requested: number;
  available: number;
}
export const insufficientStock = (problems: StockProblem[]) =>
  new AppError(409, "insufficient_stock", "Some items are not available in the requested quantity", { items: problems });
