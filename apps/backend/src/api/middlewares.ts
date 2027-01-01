import { authenticate, configureStoreSearch, defineMiddlewares } from "@medusajs/framework/http"
import { enforceAdminGoogleAllowlist } from "../lib/admin-google-auth"
import {
  apiSecurityHeadersMiddleware,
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
import { enforceAdminStoreOwnershipMiddleware } from "../lib/store-ownership"
import {
  scopeAdminOrdersMiddleware,
  scopeAdminProductsMiddleware,
  scopeAdminSalesChannelsMiddleware,
  scopeAdminStoresMiddleware,
  scopeAdminUploadsMiddleware,
} from "../lib/admin-tenant-scope"
import {
  linkRegisteredCustomerMiddleware,
  scopeAdminCustomerGroupsMiddleware,
  scopeAdminCustomersMiddleware,
  scopeAdminInventoryMiddleware,
  scopeAdminOrderChildrenMiddleware,
  scopeAdminOrderCustomersMiddleware,
  scopeAdminVariantsMiddleware,
} from "../lib/admin-tenant-entities"
import {
  enforceTenantTaxonomyScopeMiddleware,
  scopeAdminCollectionsMiddleware,
  scopeAdminProductCategoriesMiddleware,
  scopeAdminProductTagsMiddleware,
  scopeAdminProductTaxonomyRefMiddleware,
  scopeAdminProductTypesMiddleware,
} from "../lib/admin-tenant-taxonomy"
import { adminMyshopMiddlewares } from "./admin/myshop/middlewares"
import { adminMystoreMiddlewares } from "./admin/mystore/middlewares"
import { storeMyshopMiddlewares } from "./store/myshop/middlewares"
import { storeMystoreMiddlewares } from "./store/mystore/middlewares"

const authRateLimiter = createRateLimiterMiddleware({
  prefix: "auth",
  max: 20,
  windowMs: 60_000,
})

const signupRateLimiter = createRateLimiterMiddleware({
  prefix: "auth-signup",
  max: 10,
  windowMs: 15 * 60_000,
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

const whatsappOrderRateLimiter = createRateLimiterMiddleware({
  prefix: "whatsapp-order",
  max: 12,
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

const mcpGatewayRateLimiter = createRateLimiterMiddleware({
  prefix: "mcp-gateway",
  max: 120,
  windowMs: 60_000,
})

const mcpOAuthRateLimiter = createRateLimiterMiddleware({
  prefix: "mcp-oauth",
  max: 40,
  windowMs: 60_000,
})

const mcpOAuthDcrRateLimiter = createRateLimiterMiddleware({
  prefix: "mcp-oauth-dcr",
  max: 10,
  windowMs: 60_000,
})

const mediaProxyRateLimiter = createRateLimiterMiddleware({
  prefix: "media-proxy",
  max: 600,
  windowMs: 60_000,
  bypassIfTrustedSsr: true,
})

export default defineMiddlewares({
  routes: [
    {
      matcher: "/.well-known/*",
      middlewares: [apiSecurityHeadersMiddleware],
    },
    {
      matcher: "/media/*",
      middlewares: [securityHeadersMiddleware, mediaProxyRateLimiter],
    },
    {
      matcher: "/oauth/*",
      middlewares: [securityHeadersMiddleware, mcpOAuthRateLimiter],
    },
    {
      matcher: "/oauth/register",
      method: ["POST"],
      middlewares: [apiSecurityHeadersMiddleware, mcpOAuthDcrRateLimiter],
    },
    {
      matcher: "/oauth/token",
      method: ["POST"],
      bodyParser: { sizeLimit: "64kb" },
      middlewares: [apiSecurityHeadersMiddleware, mcpOAuthRateLimiter],
    },
    {
      matcher: "/oauth/revoke",
      method: ["POST"],
      bodyParser: { sizeLimit: "32kb" },
      middlewares: [apiSecurityHeadersMiddleware, mcpOAuthRateLimiter],
    },
    {
      matcher: "/mcp",
      bodyParser: { sizeLimit: "8mb" },
      middlewares: [apiSecurityHeadersMiddleware, mcpGatewayRateLimiter],
    },
    {
      matcher: "/store/*",
      middlewares: [
        apiSecurityHeadersMiddleware,
        originGuardMiddleware,
        storeTenantContextMiddleware,
      ],
    },
    {
      matcher: "/admin/*",
      middlewares: [apiSecurityHeadersMiddleware, originGuardMiddleware],
    },
    {
      matcher: "/auth/*",
      middlewares: [apiSecurityHeadersMiddleware, authRateLimiter],
    },
    {
      method: ["POST"],
      matcher: "/auth/myshop/register",
      bodyParser: { sizeLimit: "16kb" },
      middlewares: [apiSecurityHeadersMiddleware, originGuardMiddleware, signupRateLimiter],
    },
    {
      method: ["GET", "POST"],
      matcher: "/auth/user/google",
      middlewares: [
        authenticate("user", "bearer", { allowUnregistered: true, requireMfa: false }),
        enforceAdminGoogleAllowlist,
      ],
    },
    {
      method: ["GET", "POST"],
      matcher: "/auth/user/google/callback",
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
      matcher: "/store/collections*",
      middlewares: [enforceTenantTaxonomyScopeMiddleware],
    },
    {
      matcher: "/store/product-categories*",
      middlewares: [enforceTenantTaxonomyScopeMiddleware],
    },
    {
      matcher: "/store/product-tags*",
      middlewares: [enforceTenantTaxonomyScopeMiddleware],
    },
    {
      matcher: "/store/product-types*",
      middlewares: [enforceTenantTaxonomyScopeMiddleware],
    },
    {
      matcher: "/store/carts*",
      middlewares: [cartRateLimiter, enforceTenantCartScopeMiddleware],
    },
    {
      matcher: "/store/customers",
      middlewares: [linkRegisteredCustomerMiddleware],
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
      method: ["POST"],
      matcher: "/store/mystore/whatsapp-order",
      bodyParser: { sizeLimit: "32kb" },
      middlewares: [whatsappOrderRateLimiter, requireTenantContextMiddleware],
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
    // Core admin catalog/orders are scoped to the admin's active store
    // (its dedicated sales channel). Registered without a method so they run
    // before Medusa's own validators. See lib/admin-tenant-scope.ts.
    {
      matcher: "/admin/products*",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        scopeAdminProductsMiddleware,
        scopeAdminProductTaxonomyRefMiddleware,
      ],
    },
    {
      matcher: "/admin/orders*",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        scopeAdminOrdersMiddleware,
        scopeAdminOrderCustomersMiddleware,
      ],
    },
    {
      matcher: "/admin/draft-orders*",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        scopeAdminOrdersMiddleware,
        scopeAdminOrderCustomersMiddleware,
      ],
    },
    // Customers, returns, variants, and catalog taxonomies follow the same active-store rules.
    // See lib/admin-tenant-entities.ts and lib/admin-tenant-taxonomy.ts.
    ...[
      ["/admin/customers*", scopeAdminCustomersMiddleware],
      ["/admin/customer-groups*", scopeAdminCustomerGroupsMiddleware],
      ["/admin/product-tags*", scopeAdminProductTagsMiddleware],
      ["/admin/product-types*", scopeAdminProductTypesMiddleware],
      ["/admin/collections*", scopeAdminCollectionsMiddleware],
      ["/admin/product-categories*", scopeAdminProductCategoriesMiddleware],
      ["/admin/returns*", scopeAdminOrderChildrenMiddleware],
      ["/admin/claims*", scopeAdminOrderChildrenMiddleware],
      ["/admin/exchanges*", scopeAdminOrderChildrenMiddleware],
      ["/admin/order-edits*", scopeAdminOrderChildrenMiddleware],
      ["/admin/order-changes*", scopeAdminOrderChildrenMiddleware],
      ["/admin/product-variants*", scopeAdminVariantsMiddleware],
      ["/admin/inventory-items*", scopeAdminInventoryMiddleware],
      ["/admin/reservations*", scopeAdminInventoryMiddleware],
    ].map(([matcher, scope]) => ({
      matcher: matcher as string,
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        scope as typeof scopeAdminCustomersMiddleware,
      ],
    })),
    {
      matcher: "/admin/sales-channels*",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        scopeAdminSalesChannelsMiddleware,
      ],
    },
    {
      matcher: "/admin/stores*",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        scopeAdminStoresMiddleware,
      ],
    },
    {
      matcher: "/admin/uploads*",
      middlewares: [
        authenticate("user", ["session", "bearer", "api-key"]),
        scopeAdminUploadsMiddleware,
      ],
    },
    // An admin can only open the stores their own account created.
    {
      matcher: "/admin/mystore/stores/*",
      middlewares: [enforceAdminStoreOwnershipMiddleware],
    },
    {
      matcher: "/admin/mystore/mcp/stores/*",
      middlewares: [enforceAdminStoreOwnershipMiddleware],
    },
    {
      matcher: "/admin/myshop/stores/*",
      middlewares: [enforceAdminStoreOwnershipMiddleware],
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
