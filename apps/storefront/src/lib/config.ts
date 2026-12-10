import { getLocaleHeader } from "@lib/util/get-locale-header"
import { mockMyStoreFetch, shouldUseMockMyStore } from "@lib/mock-mystore"
import Medusa, { FetchArgs, FetchInput } from "@medusajs/js-sdk"

// Defaults to standard port for MyStore commerce server
let MYSTORE_BACKEND_URL = "http://localhost:9000"

if (process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL) {
  MYSTORE_BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
}

export const sdk = new Medusa({
  baseUrl: MYSTORE_BACKEND_URL,
  debug: process.env.NODE_ENV === "development",
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "pk_mock",
})

const originalFetch = sdk.client.fetch.bind(sdk.client)

sdk.client.fetch = async <T>(
  input: FetchInput,
  init?: FetchArgs
): Promise<T> => {
  if (shouldUseMockMyStore()) {
    return mockMyStoreFetch<T>(input, init)
  }

  const headers = init?.headers ?? {}
  let localeHeader: Record<string, string | null> | undefined
  try {
    localeHeader = await getLocaleHeader()
    headers["x-medusa-locale"] ??= localeHeader["x-medusa-locale"]
  } catch {}

  const newHeaders = {
    ...localeHeader,
    ...headers,
  }
  init = {
    ...init,
    headers: newHeaders,
  }

  try {
    return await originalFetch(input, init)
  } catch (error) {
    const err = error as { status?: number; cause?: { code?: string }; message?: string }
    const isNetworkError =
      err?.status === undefined &&
      (err instanceof TypeError ||
        err?.cause?.code === "ECONNREFUSED" ||
        err?.message?.includes("fetch failed"))
    if (isNetworkError) {
      return mockMyStoreFetch<T>(input, init)
    }
    throw error
  }
}
