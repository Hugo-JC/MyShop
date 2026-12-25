import { getRequiredSecret } from "@lib/env"
import { MOCK_REGIONS } from "@lib/mock-mystore"
import { stripInternalHeaders } from "@lib/request-headers"
import { getRegionMapCacheState, isRegionMapFresh } from "@lib/proxy-cache"
import { getTenantDirectory } from "@lib/tenant-directory"
import {
  getConfiguredDefaultTenantSlug,
  getConfiguredTenantSlugs,
  normalizeTenantSlug,
  resolveTenantPath,
} from "@lib/tenant"
import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL?.replace(
  /\/+$/,
  ""
)
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "dk"

function buildBackendProxyHeaders(request?: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {
    "x-publishable-api-key": PUBLISHABLE_API_KEY || "",
    "x-mystore-ssr-auth": getRequiredSecret("MYSHOP_SSR_SECRET"),
  }
  const clientIp =
    request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request?.headers.get("x-real-ip")?.trim()
  if (clientIp) {
    headers["x-mystore-client-ip"] = clientIp
  }
  return headers
}

async function getRegionMap(request?: NextRequest) {
  const state = getRegionMapCacheState()

  if (!isRegionMapFresh()) {
    let regions: HttpTypes.StoreRegion[] = MOCK_REGIONS

    if (BACKEND_URL && PUBLISHABLE_API_KEY) {
      try {
        const response = await fetch(`${BACKEND_URL}/store/regions`, {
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
      return new Map<string, HttpTypes.StoreRegion>()
    }

    state.regionMap.clear()
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        state.regionMap.set(c.iso_2?.toLowerCase() ?? "", region)
      })
    })

    state.regionMapUpdated = Date.now()
  }

  return state.regionMap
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
 * Proxy middleware for root landing routing, dynamic tenant store resolution
 * (driven by the backend store directory), and fail-closed unknown store handling.
 */
export async function proxy(request: NextRequest) {
  const sanitizedRequestHeaders = stripInternalHeaders(request.headers)

  if (request.nextUrl.pathname.includes(".")) {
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

  const directory = await getTenantDirectory()
  const knownTenantSet = new Set<string>(getConfiguredTenantSlugs())
  directory?.forEach((_, slug) => knownTenantSet.add(slug))
  const knownTenants = Array.from(knownTenantSet)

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
    if (cookieSlug && knownTenantSet.has(cookieSlug)) {
      tenantSlug = cookieSlug
    }
  }
  if (!tenantSlug) {
    const configuredDefault = getConfiguredDefaultTenantSlug()
    if (configuredDefault && knownTenantSet.has(configuredDefault)) {
      tenantSlug = configuredDefault
    }
  }
  if (!tenantSlug) {
    // No explicit tenant, valid cookie, directory entry, or configured default:
    // send legacy/unscoped paths to the landing page instead of guessing a store.
    return NextResponse.redirect(new URL("/", request.url), { status: 307 })
  }

  const resolvedStoreDefaultCountry = directory?.get(
    tenantSlug
  )?.defaultCountryCode

  const previewParam = request.nextUrl.searchParams.get("preview")?.trim().toLowerCase()
  const previewTokenParam = request.nextUrl.searchParams.get("preview_token")?.trim()

  const requestHeaders = sanitizedRequestHeaders
  requestHeaders.set("x-mystore-tenant", tenantSlug)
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
  const canonicalTenant = tenantSlug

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
  redirectRes.cookies.set("_mystore_tenant", tenantSlug, {
    ...cookieFlags,
    maxAge: 60 * 60 * 24 * 30,
  })
  return redirectRes
}

export const config = {
  matcher: [
    "/((?!api(?:/|$)|ucp(?:/|$)|buy(?:/|$)|_next(?:/|$)|favicon.ico|images(?:/|$)|assets(?:/|$)|png(?:/|$)|svg(?:/|$)|jpg(?:/|$)|jpeg(?:/|$)|gif(?:/|$)|webp(?:/|$)).*)",
  ],
}
