import "server-only"
import { cookies as nextCookies, headers as nextHeaders } from "next/headers"

export const WISHLIST_GUEST_COOKIE = "_mystore_wl_guest"
export const LEGACY_WISHLIST_GUEST_COOKIE = "_myshop_wl_guest"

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
  } catch {
    // Ignore when called outside request header context
  }

  return (
    Boolean(process.env.NEXT_PUBLIC_BASE_URL?.startsWith("https://")) ||
    process.env.NODE_ENV === "production"
  )
}

export async function getCookieSecurityOptions(overrides?: {
  httpOnly?: boolean
  maxAge?: number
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

  return {
    path: "/",
    httpOnly: overrides?.httpOnly ?? true,
    sameSite,
    secure,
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

    if (!token) {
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
    const canonical = cookies.get(WISHLIST_GUEST_COOKIE)?.value
    if (canonical) {
      return { name: WISHLIST_GUEST_COOKIE, value: canonical }
    }
    const legacy = cookies.get(LEGACY_WISHLIST_GUEST_COOKIE)?.value
    if (legacy) {
      return { name: LEGACY_WISHLIST_GUEST_COOKIE, value: legacy }
    }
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

export const setAuthToken = async (token: string) => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7,
  })
  cookies.set("_mystore_jwt", token, opts)
}

export const removeAuthToken = async () => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({ httpOnly: true, maxAge: -1 })
  cookies.set("_mystore_jwt", "", opts)
  cookies.set("_medusa_jwt", "", opts)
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
  return (
    cookies.get("_mystore_cart_id")?.value ??
    cookies.get("_medusa_cart_id")?.value
  )
}

export const setCartId = async (cartId: string) => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7,
  })
  cookies.set("_mystore_cart_id", cartId, opts)
}

export const removeCartId = async () => {
  const cookies = await nextCookies()
  const opts = await getCookieSecurityOptions({ httpOnly: true, maxAge: -1 })
  cookies.set("_mystore_cart_id", "", opts)
  cookies.set("_medusa_cart_id", "", opts)
}
