import {
  MiddlewareRoute,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { GetStoreThemeQuerySchema } from "../mystore/middlewares"

export const storeMyshopMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/myshop/theme",
    method: "GET",
    middlewares: [validateAndTransformQuery(GetStoreThemeQuerySchema, {})],
  },
]
