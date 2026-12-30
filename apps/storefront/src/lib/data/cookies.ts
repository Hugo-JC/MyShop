import "server-only"
import { cookies as nextCookies, headers as nextHeaders } from "next/headers"
import {
  isReservedTenantSlug,
  normalizeTenantSlug,
  resolveTenantSlug,
} from "@lib/tenant"
import { isJwtExpired } from "@lib/util/jwt"

export const WISHLIST_GUEST_COOKIE = "_mystore_wl_guest"

export function getWishlistGuestCookieName(tenantSlug: string): string {
  const safeSlug =
    normalizeTenantSlug(tenantSlug) || resolveTenantSlug([tenantSlug])
  return `${WISHLIST_GUEST_COOKIE}_${safeSlug}`
}

export async function removeWishlistGuestCookie(): Promise<void> {
  const cookies = await nextCookies()
  const cookieName = getWishlistGuestCookieName(await getCurrentTenantSlug())
  const opts = await getCookieSecurityOptions({ httpOnly: true, maxAge: -1 })
  cookies.set(cookieName, "", opts)
}

export async function getCurrentTenantSlug(): Promise<string> {
  let requestHeaders: Awaited<ReturnType<typeof nextHeaders>> | undefined
  let cookieStore: Awaited<ReturnType<typeof nextCookies>> | undefined
  try {
    requestHeaders = await nextHeaders()
  } catch {
    // Calls outside a request use the default tenant.
  }
  try {
    cookieStore = await nextCookies()
  } catch {
    // Calls outside a request use the default tenant.
  }

  return resolveTenantSlug([
    requestHeaders?.get("x-mystore-tenant"),
    cookieStore?.get("_mystore_tenant")?.value,
  ])
}

export async function isHttpsContext(): Promise<boolean> {
  try {
    const reqHeaders = await nextHeaders()
    const forwardedProto = reqHeaders
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      ?.toLowerCase()
    if (forwardedProto === "https") return true
    if (forwardedProto === "http") return false

    const origin = reqHeaders.get("origin") || reqHeaders.get("referer") || ""
    if (origin.startsWith("https://")) return true
    if (origin.startsWith("http://")) return false

    const host = (
      reqHeaders.get("x-forwarded-host") ||
      reqHeaders.get("host") ||
      ""
    )
      .split(",")[0]
      ?.trim()
      .toLowerCase()
    if (
      host.startsWith("localhost") ||
      host.startsWith("127.0.0.1") ||
      host.startsWith("[::1]")
    ) {
      return false
    }
  } catch {
    // Ignore when called outside request header context
  }

  return (
    Boolean(process.env.NEXT_PUBLIC_BASE_URL?.startsWith("https://")) ||
    process.env.NODE_ENV === "production"
  )
}

export async function resolveCookieDomain(): Promise<string | undefined> {
  let host = ""
  try {
    const reqHeaders = await nextHeaders()
    const rawHost =
      reqHeaders.get("x-forwarded-host") || reqHeaders.get("host") || ""
    host = rawHost.split(",")[0]?.trim().toLowerCase().split(":")[0] || ""
  } catch {
    return undefined
  }

  if (!host || host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) {
    return undefined
  }

  const configured = process.env.COOKIE_DOMAIN?.trim().toLowerCase()
  if (configured) {
    if (!/^\.?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(configured)) {
      return undefined
    }
    const bare = configured.startsWith(".") ? configured.slice(1) : configured
    if (host === bare || host.endsWith(`.${bare}`)) {
      return `.${bare}`
    }
    return undefined
  }

  // Enable cross-subdomain SSO out of the box for *.localhost in local dev.
  if (host.endsWith(".localhost")) {
    return ".localhost"
  }

  return undefined
}

export async function getCookieSecurityOptions(overrides?: {
  httpOnly?: boolean
  maxAge?: number
  crossSubdomain?: boolean
}) {
  const isHttps = await isHttpsContext()
  const configuredSameSite = process.env.COOKIE_SAME_SITE
    ?.trim()
    .toLowerCase() as "lax" | "strict" | "none" | undefined

  const sameSite: "lax" | "strict" | "none" =
    configuredSameSite === "none" ||
    configuredSameSite === "lax" ||
    configuredSameSite === "strict"
      ? configuredSameSite === "none" && !isHttps
        ? "lax"
        : configuredSameSite
      : isHttps
        ? "none"
        : "lax"

  const secure = sameSite === "none" ? true : isHttps
  const domain =
    overrides?.crossSubdomain === false
      ? undefined
      : await resolveCookieDomain()

  return {
    path: "/",
    httpOnly: overrides?.httpOnly ?? true,
    sameSite,
    secure,
    ...(domain ? { domain } : {}),
    ...(secure && sameSite === "none" ? { partitioned: true } : {}),
    ...(overrides?.maxAge !== undefined ? { maxAge: overrides.maxAge } : {}),
  }
}

export const getAuthHeaders = async (): Promise<
  { authorization: string } | Record<string, never>
> => {
  try {
    const cookies = await nextCookies()
    const token =
      cookies.get("_mystore_jwt")?.value ?? cookies.get("_medusa_jwt")?.value

    if (!token || isJwtExpired(token)) {
      return {}
    }

    return { authorization: `Bearer ${token}` }
  } catch {
    return {}
  }
}

export const getWishlistGuestCookie = async (): Promise<{
  name: string
  value: string
} | null> => {
  try {
    const cookies = await nextCookies()
    const cookieName = getWishlistGuestCookieName(
      await getCurrentTenantSlug()
    )
    const value = cookies.get(cookieName)?.value
    if (value) return { name: WISHLIST_GUEST_COOKIE, value }
    return null
  } catch {
    return null
  }
}

export const getCacheTag = async (tag: string): Promise<string> => {
  try {
    const cookies = await nextCookies()
    const cacheId =
      cookies.get("_mystore_cache_id")?.value ??
      cookies.get("_medusa_cache_id")?.value

    if (!cacheId) {
      return ""
    }

    return `${tag}-${cacheId}`
  } catch {
    return ""
  }
}

export const getCacheOptions = async (
  tag: string
): Promise<{ tags: string[] } | Record<string, never>> => {
  if (typeof window !== "undefined") {
    return {}
  }

  const cacheTag = await getCacheTag(tag)

  if (!cacheTag) {
    return {}
  }

  return { tags: [`${cacheTag}`] }
}

export const getSharedCacheOptions = (
  tags: string[],
  revalidateSeconds = 60
): { tags: string[]; revalidate: number } | Record<string, never> => {
  if (typeof window !== "undefined") {
    return {}
  }

  const cleanTags = Array.from(
    new Set(tags.map((item) => item.trim()).filter(Boolean))
  )

  return {
    tags: cleanTags,
    revalidate: revalidateSeconds,
  }
}

export const setAuthToken = async (token: string) => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7,
    crossSubdomain: true,
  })
  cookies.set("_mystore_jwt", token, opts)
}

export const removeAuthToken = async () => {
  const cookies = await nextCookies()
  const sharedOpts = await getCookieSecurityOptions({
    httpOnly: true,
    maxAge: -1,
    crossSubdomain: true,
  })
  const hostOpts = await getCookieSecurityOptions({
    httpOnly: true,
    maxAge: -1,
    crossSubdomain: false,
  })
  cookies.set("_mystore_jwt", "", sharedOpts)
  cookies.set("_medusa_jwt", "", sharedOpts)
  if (sharedOpts.domain) {
    cookies.set("_mystore_jwt", "", hostOpts)
    cookies.set("_medusa_jwt", "", hostOpts)
  }
}

export type PendingCustomer = {
  email: string
  first_name?: string
  last_name?: string
  phone?: string
}

export const setPendingCustomer = async (customer: PendingCustomer) => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({
    httpOnly: true,
    maxAge: 60 * 60 * 24,
  })
  cookies.set("_mystore_pending_customer", JSON.stringify(customer), opts)
}

export const getPendingCustomer = async (): Promise<PendingCustomer | null> => {
  const cookies = await nextCookies()
  const value =
    cookies.get("_mystore_pending_customer")?.value ??
    cookies.get("_medusa_pending_customer")?.value

  if (!value) {
    return null
  }

  try {
    return JSON.parse(value) as PendingCustomer
  } catch {
    return null
  }
}

export const removePendingCustomer = async () => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({ httpOnly: true, maxAge: -1 })
  cookies.set("_mystore_pending_customer", "", opts)
  cookies.set("_medusa_pending_customer", "", opts)
}

export const getCartId = async () => {
  const cookies = await nextCookies()
  const tenantSlug = await getCurrentTenantSlug()
  return (
    cookies.get(`_mystore_cart_id_${tenantSlug}`)?.value ??
    cookies.get(`_medusa_cart_id_${tenantSlug}`)?.value
  )
}

export const setCartId = async (cartId: string, tenantSlug?: string) => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7,
  })
  const resolvedTenantSlug =
    tenantSlug === undefined
      ? await getCurrentTenantSlug()
      : normalizeTenantSlug(tenantSlug)
  if (!resolvedTenantSlug || isReservedTenantSlug(resolvedTenantSlug)) {
    throw new Error("Cannot store a cart for an invalid or reserved tenant")
  }
  cookies.set(`_mystore_cart_id_${resolvedTenantSlug}`, cartId, opts)
}

export const removeCartId = async (tenantSlug?: string) => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({ httpOnly: true, maxAge: -1 })
  const resolvedTenantSlug =
    tenantSlug === undefined
      ? await getCurrentTenantSlug()
      : normalizeTenantSlug(tenantSlug)
  if (!resolvedTenantSlug || isReservedTenantSlug(resolvedTenantSlug)) {
    throw new Error("Cannot remove a cart for an invalid or reserved tenant")
  }
  cookies.set(`_mystore_cart_id_${resolvedTenantSlug}`, "", opts)
  cookies.set(`_medusa_cart_id_${resolvedTenantSlug}`, "", opts)
}
