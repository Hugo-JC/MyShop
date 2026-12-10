import {
  MiddlewareRoute,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { GetStoreThemeQuerySchema } from "../myshop/middlewares"

export const storeMystoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/mystore/theme",
    method: "GET",
    middlewares: [validateAndTransformQuery(GetStoreThemeQuerySchema, {})],
  },
]
