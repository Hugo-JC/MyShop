import {
  MiddlewareRoute,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const GetStoreThemeQuerySchema = z.object({
  host: z.string().optional(),
  tenant: z.string().optional(),
})

export type GetStoreThemeQuerySchema = z.infer<typeof GetStoreThemeQuerySchema>

export const storeMyshopMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/myshop/theme",
    method: "GET",
    middlewares: [validateAndTransformQuery(GetStoreThemeQuerySchema, {})],
  },
]
