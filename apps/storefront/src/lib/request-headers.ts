const INTERNAL_REQUEST_HEADER_PREFIXES = ["x-mystore-", "x-myshop-"] as const

/**
 * Removes internal MyShop headers supplied by the client so the proxy can
 * set trusted values itself. Without this, a visitor could forge
 * `x-mystore-tenant`, `x-mystore-preview`, or `x-mystore-ssr-auth`.
 */
export function stripInternalHeaders(headers: Headers): Headers {
  const cleaned = new Headers()
  headers.forEach((value, key) => {
    const lowerKey = key.toLowerCase()
    const isInternal = INTERNAL_REQUEST_HEADER_PREFIXES.some((prefix) =>
      lowerKey.startsWith(prefix)
    )
    if (!isInternal) {
      cleaned.append(key, value)
    }
  })
  return cleaned
}
