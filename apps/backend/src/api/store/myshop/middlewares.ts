import {
  authenticate,
  MiddlewareRoute,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { GetStoreThemeQuerySchema } from "../mystore/middlewares"

export const storeMyshopMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/myshop/theme",
    method: "GET",
    middlewares: [
      authenticate("user", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
      validateAndTransformQuery(GetStoreThemeQuerySchema, {}),
    ],
  },
]
