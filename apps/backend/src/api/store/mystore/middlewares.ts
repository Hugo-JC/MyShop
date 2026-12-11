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
]
