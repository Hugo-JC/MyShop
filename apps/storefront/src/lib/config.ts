import { getRequiredSecret } from "@lib/env"
import { getLocaleHeader } from "@lib/util/get-locale-header"
import { normalizeTenantSlug } from "@lib/tenant"
import { mockMyStoreFetch, shouldUseMockMyStore } from "@lib/mock-mystore"
import Medusa, { FetchArgs, FetchInput } from "@medusajs/js-sdk"

// Defaults to standard port for MyStore commerce server
let MYSTORE_BACKEND_URL = "http://localhost:9000"

if (process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL) {
  MYSTORE_BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
}

export const sdk = new Medusa({
  baseUrl: MYSTORE_BACKEND_URL,
  debug: false,
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "",
})

const originalFetch = sdk.client.fetch.bind(sdk.client)

sdk.client.fetch = async <T>(
  input: FetchInput,
  init?: FetchArgs
): Promise<T> => {
  if (shouldUseMockMyStore()) {
    return mockMyStoreFetch<T>(input, init)
  }

  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
      !process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY)
  ) {
    throw new Error(
      "Storefront misconfigured: NEXT_PUBLIC_MEDUSA_BACKEND_URL and NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY are required in production."
    )
  }

  const headers = init?.headers ?? {}
  let localeHeader: Record<string, string | null> | undefined
  let tenantHeader: Record<string, string> | undefined
  let ssrHeaders: Record<string, string> | undefined

  if (typeof window !== "undefined") {
    const segments = window.location.pathname.split("/").filter(Boolean)
    const tenant = normalizeTenantSlug(segments[0])
    const maybeCountry = segments[1]?.toLowerCase()
    if (tenant && maybeCountry && /^[a-z]{2}$/.test(maybeCountry)) {
      tenantHeader = { "x-mystore-tenant": tenant }
    }
  }
  try {
    localeHeader = await getLocaleHeader()
    headers["x-medusa-locale"] ??= localeHeader["x-medusa-locale"]
  } catch {}

  if (typeof window === "undefined") {
    let reqHeaders: { get(name: string): string | null } | null = null
    try {
      const { headers: getNextHeaders } = await import("next/headers")
      reqHeaders = await getNextHeaders()
    } catch {
      reqHeaders = null
    }

    if (reqHeaders) {
      const tenant = reqHeaders.get("x-mystore-tenant")?.trim().toLowerCase()
      if (tenant) {
        tenantHeader = { "x-mystore-tenant": tenant }
      }
      const clientIp =
        reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        reqHeaders.get("x-real-ip")?.trim()
      ssrHeaders = {
        "x-mystore-ssr-auth": getRequiredSecret("MYSHOP_SSR_SECRET"),
        ...(clientIp ? { "x-mystore-client-ip": clientIp } : {}),
      }
    }
  }

  const newHeaders = {
    ...localeHeader,
    ...tenantHeader,
    ...ssrHeaders,
    ...headers,
  }
  init = {
    ...init,
    headers: newHeaders,
  }

  try {
    return await originalFetch(input, init)
  } catch (error) {
    const err = error as {
      status?: number
      cause?: { code?: string }
      message?: string
    }
    const isNetworkError =
      err?.status === undefined &&
      (err instanceof TypeError ||
        err?.cause?.code === "ECONNREFUSED" ||
        err?.message?.includes("fetch failed"))
    if (isNetworkError && shouldUseMockMyStore()) {
      return mockMyStoreFetch<T>(input, init)
    }
    throw error
  }
}
