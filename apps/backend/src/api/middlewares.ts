import { configureStoreSearch, defineMiddlewares } from "@medusajs/framework/http"
import {
  createRateLimiterMiddleware,
  originGuardMiddleware,
  securityHeadersMiddleware,
} from "../lib/security"
import { adminMyshopMiddlewares } from "./admin/myshop/middlewares"
import { adminMystoreMiddlewares } from "./admin/mystore/middlewares"
import { storeMyshopMiddlewares } from "./store/myshop/middlewares"
import { storeMystoreMiddlewares } from "./store/mystore/middlewares"

const authRateLimiter = createRateLimiterMiddleware({
  prefix: "auth",
  max: 20,
  windowMs: 60_000,
})

const cartRateLimiter = createRateLimiterMiddleware({
  prefix: "carts",
  max: 60,
  windowMs: 60_000,
})

const wishlistRateLimiter = createRateLimiterMiddleware({
  prefix: "wishlist",
  max: 60,
  windowMs: 60_000,
})

const adminMystoreRateLimiter = createRateLimiterMiddleware({
  prefix: "admin-mystore",
  max: 90,
  windowMs: 60_000,
})

export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/*",
      middlewares: [securityHeadersMiddleware, originGuardMiddleware],
    },
    {
      matcher: "/admin/*",
      middlewares: [securityHeadersMiddleware, originGuardMiddleware],
    },
    {
      matcher: "/auth/*",
      middlewares: [securityHeadersMiddleware, authRateLimiter],
    },
    {
      matcher: "/store/carts*",
      middlewares: [cartRateLimiter],
    },
    {
      matcher: "/store/mystore/wishlist*",
      middlewares: [wishlistRateLimiter],
    },
    {
      matcher: "/admin/mystore*",
      middlewares: [adminMystoreRateLimiter],
    },
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    ...storeMystoreMiddlewares,
    ...storeMyshopMiddlewares,
    ...adminMystoreMiddlewares,
    ...adminMyshopMiddlewares,
  ],
})
