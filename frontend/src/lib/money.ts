const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** 1800 -> "$18.00". All amounts in the app are integer cents. */
export const formatCents = (cents: number) => fmt.format(cents / 100);
