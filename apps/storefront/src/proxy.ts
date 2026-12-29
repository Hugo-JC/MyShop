import { getRequiredSecret } from "@lib/env"
import { MOCK_REGIONS } from "@lib/mock-mystore"
import { stripInternalHeaders } from "@lib/request-headers"
import {
  getCachedTenantCheck,
  getRegionMapCacheState,
  isRegionMapFresh,
  isStaticAssetPath,
  setCachedTenantCheck,
  withProxySingleflight,
} from "@lib/proxy-cache"
import {
  DEFAULT_TENANT_SLUG,
  getConfiguredTenantSlugs,
  normalizeTenantSlug,
  resolveTenantPath,
  resolveTenantSlug,
} from "@lib/tenant"
import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL?.replace(
  /\/+$/,
  ""
)
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "ao"
const PROXY_FETCH_TIMEOUT_MS = 2500

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = PROXY_FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

function buildBackendProxyHeaders(request?: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {
    "x-publishable-api-key": PUBLISHABLE_API_KEY || "",
    "x-mystore-ssr-auth": getRequiredSecret("MYSHOP_SSR_SECRET"),
  }
  const realIp = request?.headers.get("x-real-ip")?.trim()
  const forwardedRaw = request?.headers.get("x-forwarded-for")
  const forwardedParts = forwardedRaw
    ? forwardedRaw
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
    : []
  const clientIp =
    realIp ||
    (forwardedParts.length > 0
      ? forwardedParts[forwardedParts.length - 1]
      : undefined)
  if (clientIp) {
    headers["x-mystore-client-ip"] = clientIp
  }
  return headers
}

async function getRegionMap(request?: NextRequest) {
  const state = getRegionMapCacheState()

  if (!isRegionMapFresh()) {
    await withProxySingleflight("regions:map", async () => {
      if (isRegionMapFresh()) return

      let regions: HttpTypes.StoreRegion[] = MOCK_REGIONS

      if (BACKEND_URL && PUBLISHABLE_API_KEY) {
        try {
          const response = await fetchWithTimeout(`${BACKEND_URL}/store/regions`, {
            method: "GET",
            headers: buildBackendProxyHeaders(request),
            next: {
              revalidate: 300,
              tags: ["regions:shared"],
            },
          })

          if (response.ok) {
            const json = await response.json()
            if (json?.regions?.length) {
              regions = json.regions
            }
          }
        } catch {
          regions = MOCK_REGIONS
        }
      }

      if (!regions?.length) {
        return
      }

      state.regionMap.clear()
      regions.forEach((region: HttpTypes.StoreRegion) => {
        region.countries?.forEach((c) => {
          state.regionMap.set(c.iso_2?.toLowerCase() ?? "", region)
        })
      })

      state.regionMapUpdated = Date.now()
    })
  }

  return state.regionMap
}

async function resolveKnownTenantSlug(
  candidateSlug: string | null,
  request?: NextRequest
): Promise<{ exists: boolean; defaultCountryCode?: string }> {
  if (!candidateSlug) {
    return { exists: false }
  }

  const normalized = candidateSlug.trim().toLowerCase()
  const cached = getCachedTenantCheck(normalized)
  if (cached) {
    return {
      exists: cached.exists,
      defaultCountryCode: cached.defaultCountryCode,
    }
  }

  return withProxySingleflight(`tenant:${normalized}`, async () => {
    const rechecked = getCachedTenantCheck(normalized)
    if (rechecked) {
      return {
        exists: rechecked.exists,
        defaultCountryCode: rechecked.defaultCountryCode,
      }
    }

    if (BACKEND_URL && PUBLISHABLE_API_KEY) {
      try {
        const headers = buildBackendProxyHeaders(request)
        const response = await fetchWithTimeout(
          `${BACKEND_URL}/store/myshop/stores/${encodeURIComponent(normalized)}`,
          {
            method: "GET",
            headers,
            cache: "no-store",
          }
        )

        if (response.ok) {
          const data = (await response.json()) as {
            exists?: boolean
            store?: { default_country_code?: string }
          }
          const exists = data?.exists !== false
          const result = {
            exists,
            defaultCountryCode: data?.store?.default_country_code?.toLowerCase(),
            etag: response.headers.get("etag") ?? undefined,
          }
          setCachedTenantCheck(normalized, result)
          return {
            exists: result.exists,
            defaultCountryCode: result.defaultCountryCode,
          }
        }

        if (response.status === 404 || response.status === 403) {
          setCachedTenantCheck(normalized, { exists: false })
          return { exists: false }
        }
      } catch {
        // Fallback below if backend is unreachable or timed out
      }
    }

    const isMockConfigured = getConfiguredTenantSlugs().includes(normalized)
    return { exists: isMockConfigured }
  })
}

async function resolveFallbackActiveTenant(): Promise<string> {
  return withProxySingleflight("tenant:fallback-active", async () => {
    if (BACKEND_URL && PUBLISHABLE_API_KEY) {
      try {
        const response = await fetchWithTimeout(`${BACKEND_URL}/store/myshop/stores`, {
          method: "GET",
          headers: {
            "x-publishable-api-key": PUBLISHABLE_API_KEY,
          },
          cache: "no-store",
        })
        if (response.ok) {
          const json = (await response.json()) as {
            stores?: { slug?: string }[]
          }
          const firstSlug = normalizeTenantSlug(json?.stores?.[0]?.slug)
          if (firstSlug) {
            return firstSlug
          }
        }
      } catch {
        // Use default below
      }
    }
    return DEFAULT_TENANT_SLUG
  })
}

function rewriteStoreNotFound(
  request: NextRequest,
  slug?: string,
  reason?: string
) {
  const notFoundUrl = new URL("/loja-nao-encontrada", request.url)
  if (slug) {
    notFoundUrl.searchParams.set("slug", slug)
  }
  if (reason) {
    notFoundUrl.searchParams.set("reason", reason)
  }
  return NextResponse.rewrite(notFoundUrl, {
    status: 404,
  })
}

/**
 * Proxy middleware for root landing routing, dynamic tenant store resolution,
 * and fail-closed unknown store handling.
 */
export async function proxy(request: NextRequest) {
  const sanitizedRequestHeaders = stripInternalHeaders(request.headers)

  if (isStaticAssetPath(request.nextUrl.pathname)) {
    return NextResponse.next({ request: { headers: sanitizedRequestHeaders } })
  }

  const segments = request.nextUrl.pathname.split("/").filter(Boolean)

  // Serve Landing Page on root `/` (localhost:3000 & myshop.ao) and `/lndpage`,
  // and serve `/loja-nao-encontrada` directly without tenant injection.
  if (
    segments.length === 0 ||
    (segments.length === 1 &&
      (segments[0].toLowerCase() === "lndpage" ||
        segments[0].toLowerCase() === "loja-nao-encontrada"))
  ) {
    return NextResponse.next({ request: { headers: sanitizedRequestHeaders } })
  }

  const cacheIdCookie =
    request.cookies.get("_mystore_cache_id") ??
    request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()

  const regionMap = await getRegionMap(request)
  const countryCodes = new Set(regionMap.keys())
  const firstSegment = segments[0]?.toLowerCase()
  const normalizedFirst = normalizeTenantSlug(firstSegment)

  let knownTenants = getConfiguredTenantSlugs()
  let resolvedStoreDefaultCountry: string | undefined

  if (normalizedFirst && !countryCodes.has(firstSegment)) {
    const check = await resolveKnownTenantSlug(normalizedFirst, request)
    if (check.exists) {
      knownTenants = Array.from(new Set([...knownTenants, normalizedFirst]))
      resolvedStoreDefaultCountry = check.defaultCountryCode
    } else {
      knownTenants = knownTenants.filter((t) => t !== normalizedFirst)
    }
  }

  const pathResolution = resolveTenantPath(
    segments,
    countryCodes,
    knownTenants
  )

  if (pathResolution.kind === "root" || pathResolution.kind === "landing" || pathResolution.kind === "store-not-found-page") {
    return NextResponse.next({ request: { headers: sanitizedRequestHeaders } })
  }

  if (pathResolution.kind === "not-found") {
    const rawFirst = segments[0] || ""
    const hasUppercase = /[A-Z]/.test(rawFirst)
    const displaySlug =
      rawFirst && rawFirst.toLowerCase() === pathResolution.requestedSlug
        ? rawFirst
        : pathResolution.requestedSlug || rawFirst || firstSegment
    const effectiveReason =
      pathResolution.reason === "reserved"
        ? "reserved"
        : hasUppercase
          ? "uppercase"
          : pathResolution.reason

    return rewriteStoreNotFound(request, displaySlug, effectiveReason)
  }

  const pathTenant =
    pathResolution.kind === "tenant" ||
    pathResolution.kind === "tenant-incomplete"
      ? pathResolution.tenantSlug
      : null

  const tenantQuery = request.nextUrl.searchParams.get("tenant")
  const normalizedTenantQuery = normalizeTenantSlug(tenantQuery)
  if (
    pathTenant &&
    tenantQuery !== null &&
    normalizedTenantQuery !== pathTenant
  ) {
    return rewriteStoreNotFound(request, tenantQuery || pathTenant, "invalid")
  }

  let tenantSlug = pathTenant
  if (!tenantSlug) {
    const cookieSlug = normalizeTenantSlug(
      request.cookies.get("_mystore_tenant")?.value
    )
    if (cookieSlug) {
      const cookieCheck = await resolveKnownTenantSlug(cookieSlug, request)
      if (cookieCheck.exists) {
        tenantSlug = cookieSlug
      }
    }
    if (!tenantSlug) {
      tenantSlug =
        resolveTenantSlug([request.cookies.get("_mystore_tenant")?.value], knownTenants) ||
        (await resolveFallbackActiveTenant())
    }
  }

  const previewParam = request.nextUrl.searchParams.get("preview")?.trim().toLowerCase()
  const previewTokenParam = request.nextUrl.searchParams.get("preview_token")?.trim()

  const requestHeaders = sanitizedRequestHeaders
  if (tenantSlug) {
    requestHeaders.set("x-mystore-tenant", tenantSlug)
  }
  if (previewParam === "draft") {
    requestHeaders.set("x-mystore-preview", "draft")
  }
  if (previewTokenParam) {
    requestHeaders.set("x-mystore-preview-token", previewTokenParam)
  }

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https" ||
    process.env.NODE_ENV === "production"

  const cookieFlags = {
    path: "/",
    sameSite: (isHttps ? "none" : "lax") as "none" | "lax",
    secure: isHttps,
    ...(isHttps ? { partitioned: true } : {}),
  }

  const preferredCountry =
    resolvedStoreDefaultCountry && countryCodes.has(resolvedStoreDefaultCountry)
      ? resolvedStoreDefaultCountry
      : regionMap.has(DEFAULT_REGION)
        ? DEFAULT_REGION
        : regionMap.keys().next().value ?? DEFAULT_REGION

  const country =
    pathResolution.kind === "tenant"
      ? pathResolution.countryCode
      : pathResolution.kind === "legacy" && pathResolution.countryCode
        ? pathResolution.countryCode
        : preferredCountry
  const canonicalTenant = tenantSlug || DEFAULT_TENANT_SLUG

  if (pathResolution.kind === "tenant") {
    const hasNonCanonicalCase =
      segments[0] !== canonicalTenant || segments[1] !== country
    if (hasNonCanonicalCase) {
      const canonicalUrl = new URL(
        `/${canonicalTenant}/${country}${
          pathResolution.routeSegments.length > 0
            ? `/${pathResolution.routeSegments.join("/")}`
            : ""
        }`,
        request.url
      )
      canonicalUrl.search = request.nextUrl.search
      canonicalUrl.searchParams.delete("tenant")
      const redirectRes = NextResponse.redirect(canonicalUrl, 308)
      redirectRes.cookies.set("_mystore_tenant", canonicalTenant, {
        ...cookieFlags,
        maxAge: 60 * 60 * 24 * 30,
      })
      if (!cacheIdCookie) {
        redirectRes.cookies.set("_mystore_cache_id", cacheId, {
          ...cookieFlags,
          maxAge: 60 * 60 * 24,
        })
      }
      return redirectRes
    }

    const internalPath = [
      country,
      ...pathResolution.routeSegments,
    ].join("/")
    const internalUrl = new URL(`/${internalPath}`, request.url)
    internalUrl.searchParams.delete("tenant")
    const response = NextResponse.rewrite(internalUrl, {
      request: {
        headers: requestHeaders,
      },
    })
    response.cookies.set("_mystore_tenant", canonicalTenant, {
      ...cookieFlags,
      maxAge: 60 * 60 * 24 * 30,
    })
    if (!cacheIdCookie) {
      response.cookies.set("_mystore_cache_id", cacheId, {
        ...cookieFlags,
        maxAge: 60 * 60 * 24,
      })
    }
    return response
  }

  const suffix =
    pathResolution.kind === "tenant-incomplete"
      ? pathResolution.suffix
      : pathResolution.kind === "legacy"
        ? pathResolution.suffix
        : []
  const redirectUrl = new URL(
    `/${canonicalTenant}/${country}${
      suffix.length > 0 ? `/${suffix.join("/")}` : ""
    }`,
    request.url
  )
  redirectUrl.search = request.nextUrl.search
  redirectUrl.searchParams.delete("tenant")
  const redirectRes = NextResponse.redirect(redirectUrl, 308)
  if (!cacheIdCookie) {
    redirectRes.cookies.set("_mystore_cache_id", cacheId, {
      ...cookieFlags,
      maxAge: 60 * 60 * 24,
    })
  }
  if (tenantSlug) {
    redirectRes.cookies.set("_mystore_tenant", tenantSlug, {
      ...cookieFlags,
      maxAge: 60 * 60 * 24 * 30,
    })
  }
  return redirectRes
}

export const config = {
  matcher: [
    "/((?!api(?:/|$)|ucp(?:/|$)|buy(?:/|$)|_next(?:/|$)|favicon.ico|images(?:/|$)|assets(?:/|$)|png(?:/|$)|svg(?:/|$)|jpg(?:/|$)|jpeg(?:/|$)|gif(?:/|$)|webp(?:/|$)).*)",
  ],
}
