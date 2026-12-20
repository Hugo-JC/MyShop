import { authenticate, configureStoreSearch, defineMiddlewares } from "@medusajs/framework/http"
import { enforceAdminGoogleAllowlist } from "../lib/admin-google-auth"
import {
  createRateLimiterMiddleware,
  originGuardMiddleware,
  securityHeadersMiddleware,
} from "../lib/security"
import {
  enforceTenantCartScopeMiddleware,
  enforceTenantOrderScopeMiddleware,
  enforceTenantProductScopeMiddleware,
  enforceTenantSearchScopeMiddleware,
  requireTenantContextMiddleware,
  storeTenantContextMiddleware,
} from "../lib/tenant-guard"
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
  max: 180,
  windowMs: 60_000,
})

const themeRateLimiter = createRateLimiterMiddleware({
  prefix: "store-theme",
  max: 600,
  windowMs: 60_000,
  bypassIfTrustedSsr: true,
})

const catalogRateLimiter = createRateLimiterMiddleware({
  prefix: "store-catalog",
  max: 420,
  windowMs: 60_000,
  bypassIfTrustedSsr: true,
})

export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/*",
      middlewares: [
        securityHeadersMiddleware,
        originGuardMiddleware,
        storeTenantContextMiddleware,
      ],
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
      method: ["POST"],
      matcher: "/auth/google/user",
      middlewares: [
        authenticate("user", "bearer", { allowUnregistered: true, requireMfa: false }),
        enforceAdminGoogleAllowlist,
      ],
    },
    {
      matcher: "/store/products*",
      middlewares: [enforceTenantProductScopeMiddleware],
    },
    {
      matcher: "/store/carts*",
      middlewares: [cartRateLimiter, enforceTenantCartScopeMiddleware],
    },
    {
      matcher: "/store/orders*",
      middlewares: [enforceTenantOrderScopeMiddleware],
    },
    {
      matcher: "/store/mystore/wishlist*",
      middlewares: [wishlistRateLimiter, requireTenantContextMiddleware],
    },
    {
      matcher: "/store/customers/me/wishlist*",
      middlewares: [wishlistRateLimiter, requireTenantContextMiddleware],
    },
    {
      matcher: "/store/mystore/theme*",
      middlewares: [themeRateLimiter],
    },
    {
      matcher: "/store/mystore/products*",
      middlewares: [catalogRateLimiter, requireTenantContextMiddleware],
    },
    {
      matcher: "/store/myshop*",
      middlewares: [themeRateLimiter],
    },
    {
      matcher: "/admin/mystore*",
      middlewares: [adminMystoreRateLimiter],
    },
    {
      matcher: "/admin/myshop*",
      middlewares: [adminMystoreRateLimiter],
    },
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        enforceTenantSearchScopeMiddleware,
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
