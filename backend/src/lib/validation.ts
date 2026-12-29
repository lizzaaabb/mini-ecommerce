import { z } from "zod";

export const MAX_QUANTITY_PER_ITEM = 99;
export const MAX_LINES = 50;

const cartLine = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_ITEM),
});

// prices are deliberately NOT part of the input: the server reads them from the database
export const cartSchema = z.object({
  items: z.array(cartLine).min(1, "The cart is empty").max(MAX_LINES),
});

export const createOrderSchema = cartSchema.extend({
  customer: z.object({
    name: z.string().trim().min(1, "Name is required").max(120),
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")).pipe(z.string().max(200)),
  }),
});

export const idempotencyKeySchema = z.string().trim().min(8).max(100).optional();

export const statusSchema = z.object({
  status: z.enum(["pending", "paid", "shipped", "delivered", "cancelled"]),
});

export type CartInput = z.infer<typeof cartSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type OrderStatus = z.infer<typeof statusSchema>["status"];
