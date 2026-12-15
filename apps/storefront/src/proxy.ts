import { MOCK_REGIONS } from "@lib/mock-mystore"
import {
  DEFAULT_TENANT_SLUG,
  normalizeTenantSlug,
  resolveTenantPath,
  resolveTenantSlug,
} from "@lib/tenant"
import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "dk"

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now(),
}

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

    // Create a map of country codes to regions.
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        regionMapCache.regionMap.set(c.iso_2?.toLowerCase() ?? "", region)
      })
    })

    regionMapCache.regionMapUpdated = Date.now()
  }

  return regionMapCache.regionMap
}

/**
 * Middleware to handle region selection and onboarding status.
 */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const cacheIdCookie =
    request.cookies.get("_mystore_cache_id") ??
    request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()
  const segments = request.nextUrl.pathname.split("/").filter(Boolean)
  const regionMap = await getRegionMap(cacheId)
  const pathResolution = resolveTenantPath(
    segments,
    new Set(regionMap.keys())
  )
  if (pathResolution.kind === "not-found") {
    return new NextResponse("Not Found", { status: 404 })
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
    return new NextResponse("Not Found", { status: 404 })
  }
  const tenantSlug =
    pathTenant ??
    resolveTenantSlug([request.cookies.get("_mystore_tenant")?.value])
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

  const country =
    pathResolution.kind === "tenant"
      ? pathResolution.countryCode
      : pathResolution.kind === "legacy" && pathResolution.countryCode
        ? pathResolution.countryCode
        : regionMap.has(DEFAULT_REGION)
          ? DEFAULT_REGION
          : regionMap.keys().next().value ?? DEFAULT_REGION
  const canonicalTenant = tenantSlug || DEFAULT_TENANT_SLUG

  if (pathResolution.kind === "tenant") {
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
