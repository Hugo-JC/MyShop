import { MOCK_REGIONS } from "@lib/mock-mystore"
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
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "dk"

const STORE_LOOKUP_TTL_OK_MS = 15_000
const STORE_LOOKUP_TTL_MISS_MS = 4_000

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: 0,
}

type CachedTenantCheck = {
  exists: boolean
  defaultCountryCode?: string
  expiresAt: number
}

const tenantLookupCache = new Map<string, CachedTenantCheck>()

async function getRegionMap(cacheId: string) {
  const { regionMap, regionMapUpdated } = regionMapCache

  if (
    !regionMap.keys().next().value ||
    regionMapUpdated < Date.now() - 3600 * 1000
  ) {
    let regions: HttpTypes.StoreRegion[] = MOCK_REGIONS

    if (BACKEND_URL && PUBLISHABLE_API_KEY) {
      try {
        const response = await fetch(`${BACKEND_URL}/store/regions`, {
          method: "GET",
          headers: {
            "x-publishable-api-key": PUBLISHABLE_API_KEY,
          },
          next: {
            revalidate: 3600,
            tags: [`regions-${cacheId}`],
          },
          cache: "force-cache",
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
      return new Map<string, HttpTypes.StoreRegion>()
    }

    regionMapCache.regionMap.clear()
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        regionMapCache.regionMap.set(c.iso_2?.toLowerCase() ?? "", region)
      })
    })

    regionMapCache.regionMapUpdated = Date.now()
  }

  return regionMapCache.regionMap
}

async function resolveKnownTenantSlug(
  candidateSlug: string | null
): Promise<{ exists: boolean; defaultCountryCode?: string }> {
  if (!candidateSlug) {
    return { exists: false }
  }

  const now = Date.now()
  const cached = tenantLookupCache.get(candidateSlug)
  if (cached && cached.expiresAt > now) {
    return {
      exists: cached.exists,
      defaultCountryCode: cached.defaultCountryCode,
    }
  }

  if (BACKEND_URL && PUBLISHABLE_API_KEY) {
    try {
      const response = await fetch(
        `${BACKEND_URL}/store/myshop/stores/${encodeURIComponent(candidateSlug)}`,
        {
          method: "GET",
          headers: {
            "x-publishable-api-key": PUBLISHABLE_API_KEY,
          },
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
        }
        tenantLookupCache.set(candidateSlug, {
          ...result,
          expiresAt: now + STORE_LOOKUP_TTL_OK_MS,
        })
        return result
      }

      if (response.status === 404 || response.status === 403) {
        tenantLookupCache.set(candidateSlug, {
          exists: false,
          expiresAt: now + STORE_LOOKUP_TTL_MISS_MS,
        })
        return { exists: false }
      }
    } catch {
      // Fallback below if backend is unreachable
    }
  }

  const isMockConfigured = getConfiguredTenantSlugs().includes(candidateSlug)
  return { exists: isMockConfigured }
}

async function resolveFallbackActiveTenant(): Promise<string> {
  if (BACKEND_URL && PUBLISHABLE_API_KEY) {
    try {
      const response = await fetch(`${BACKEND_URL}/store/myshop/stores`, {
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
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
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
    return NextResponse.next()
  }

  const cacheIdCookie =
    request.cookies.get("_mystore_cache_id") ??
    request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()

  const regionMap = await getRegionMap(cacheId)
  const countryCodes = new Set(regionMap.keys())
  const firstSegment = segments[0]?.toLowerCase()
  const normalizedFirst = normalizeTenantSlug(firstSegment)

  let knownTenants = getConfiguredTenantSlugs()
  let resolvedStoreDefaultCountry: string | undefined

  if (normalizedFirst && !countryCodes.has(firstSegment)) {
    const check = await resolveKnownTenantSlug(normalizedFirst)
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
    return NextResponse.next()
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
      const cookieCheck = await resolveKnownTenantSlug(cookieSlug)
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

  const requestHeaders = new Headers(request.headers)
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
