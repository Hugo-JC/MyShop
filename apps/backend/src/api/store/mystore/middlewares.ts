import {
  authenticate,
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const GetStoreThemeQuerySchema = z.object({
  host: z.string().trim().max(120).optional(),
  tenant: z.string().trim().max(64).optional(),
  preview: z.enum(["published", "draft"]).optional(),
  preview_token: z.string().trim().max(512).optional(),
})
export type GetStoreThemeQuerySchema = z.infer<typeof GetStoreThemeQuerySchema>

export const ListStoreProductsQuerySchema = z.object({
  tenant: z.string().trim().max(64).optional(),
  q: z.string().trim().max(120).optional(),
  category_id: z
    .union([
      z.string().trim().min(1).max(120),
      z.array(z.string().trim().min(1).max(120)),
    ])
    .optional(),
  tag_id: z
    .union([
      z.string().trim().min(1).max(120),
      z.array(z.string().trim().min(1).max(120)),
    ])
    .optional(),
  region_id: z.string().trim().min(1).max(120).optional(),
  currency_code: z.string().trim().min(3).max(3).optional(),
  sales_channel_id: z.string().trim().min(1).max(120).optional(),
  sort: z
    .enum([
      "created_at:desc",
      "created_at:asc",
      "title:asc",
      "title:desc",
      "price:asc",
      "price:desc",
    ])
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})
export type ListStoreProductsQuerySchema = z.infer<
  typeof ListStoreProductsQuerySchema
>

export const AddWishlistItemSchema = z.object({
  product_id: z.string().trim().min(1).max(120),
  variant_id: z.string().trim().min(1).max(120).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
})
export type AddWishlistItemSchema = z.infer<typeof AddWishlistItemSchema>

export const RemoveWishlistItemQuerySchema = z.object({
  variant_id: z.string().trim().min(1).max(120).optional(),
})
export type RemoveWishlistItemQuerySchema = z.infer<
  typeof RemoveWishlistItemQuerySchema
>

export const RemoveCustomerWishlistQuerySchema = z.object({
  product_id: z.string().trim().min(1).max(120),
  variant_id: z.string().trim().min(1).max(120).optional(),
})
export type RemoveCustomerWishlistQuerySchema = z.infer<
  typeof RemoveCustomerWishlistQuerySchema
>

export const storeMystoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/mystore/theme",
    method: "GET",
    middlewares: [
      authenticate("user", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
      validateAndTransformQuery(GetStoreThemeQuerySchema, {}),
    ],
  },
  {
    matcher: "/store/mystore/products",
    method: "GET",
    middlewares: [validateAndTransformQuery(ListStoreProductsQuerySchema, {})],
  },
  {
    matcher: "/store/mystore/wishlist",
    method: "GET",
    middlewares: [
      authenticate("customer", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
    ],
  },
  {
    matcher: "/store/mystore/wishlist/items",
    method: "POST",
    middlewares: [
      authenticate("customer", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
      validateAndTransformBody(AddWishlistItemSchema),
    ],
  },
  {
    matcher: "/store/mystore/wishlist/items/:productId",
    method: "DELETE",
    middlewares: [
      authenticate("customer", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
      validateAndTransformQuery(RemoveWishlistItemQuerySchema, {}),
    ],
  },
  {
    matcher: "/store/mystore/wishlist/merge",
    method: "POST",
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
  {
    matcher: "/store/mystore/carts",
    method: "GET",
    middlewares: [
      authenticate("customer", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
    ],
  },
  {
    matcher: "/store/customers/me/wishlist",
    method: "POST",
    middlewares: [validateAndTransformBody(AddWishlistItemSchema)],
  },
  {
    matcher: "/store/customers/me/wishlist",
    method: "DELETE",
    middlewares: [
      validateAndTransformQuery(RemoveCustomerWishlistQuerySchema, {}),
    ],
  },
]
