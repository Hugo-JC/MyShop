export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
])

export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable"

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Range, If-None-Match, If-Modified-Since",
  "Access-Control-Max-Age": "86400",
}

export type PathValidationResult =
  | { ok: true; key: string }
  | { ok: false; status: 400 | 403; message: string }

/**
 * Validates that an incoming URL pathname strictly addresses an image object
 * under `/myshop/` without traversal, encoded separator, or null-byte tricks.
 */
export function validateProxyObjectPath(rawPathname: string): PathValidationResult {
  if (!rawPathname || rawPathname.includes("\0")) {
    return { ok: false, status: 400, message: "Caminho invalido." }
  }

  // Block encoded traversal and path separators before decoding.
  if (/%2e|%2f|%5c|%00/i.test(rawPathname)) {
    return { ok: false, status: 400, message: "Sequencia de caminho nao permitida." }
  }

  let decoded: string
  try {
    decoded = decodeURIComponent(rawPathname)
  } catch {
    return { ok: false, status: 400, message: "Codificacao de caminho invalida." }
  }

  if (
    decoded.includes("\0") ||
    decoded.includes("\\") ||
    decoded.includes("//") ||
    decoded.includes("..")
  ) {
    return { ok: false, status: 400, message: "Traversal ou barra invalida detetada." }
  }

  if (!decoded.startsWith("/myshop/")) {
    return {
      ok: false,
      status: 403,
      message: "Acesso restrito a objetos sob o prefixo /myshop/.",
    }
  }

  const key = decoded.slice(1)
  const segments = key.split("/")
  // Expected: myshop/{tenant}/{folder}/{filename} (at least 4 non-empty segments)
  if (
    segments.length < 4 ||
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    return { ok: false, status: 400, message: "Estrutura de chave de midia invalida." }
  }

  if (!/^[a-zA-Z0-9._\-/]+$/.test(key)) {
    return { ok: false, status: 400, message: "Caracteres nao permitidos no caminho." }
  }

  return { ok: true, key }
}

export function normalizeB2Endpoint(endpoint: string | undefined, region: string): string {
  const cleanRegion = region.trim()
  const fallback = `https://s3.${cleanRegion}.backblazeb2.com`
  const raw = (endpoint || "").trim().replace(/\/+$/, "")
  if (!raw) return fallback

  // Guard against passing the marketing site instead of the S3-compatible endpoint.
  try {
    const parsed = new URL(raw)
    if (
      parsed.hostname === "backblazeb2.com" ||
      parsed.hostname === "www.backblazeb2.com"
    ) {
      return fallback
    }
    return parsed.origin
  } catch {
    return fallback
  }
}

export function buildB2ObjectUrl(input: {
  endpoint?: string
  region: string
  bucket: string
  key: string
}): string {
  const baseEndpoint = normalizeB2Endpoint(input.endpoint, input.region)
  const cleanBucket = input.bucket.trim().replace(/^\/+|\/+$/g, "")
  const encodedKey = input.key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")
  return `${baseEndpoint}/${encodeURIComponent(cleanBucket)}/${encodedKey}`
}

export function isAllowedImageContentType(rawContentType: string | null): boolean {
  if (!rawContentType) return false
  const mime = rawContentType.split(";")[0].trim().toLowerCase()
  return ALLOWED_IMAGE_MIME_TYPES.has(mime)
}

export function sanitizeImageResponseHeaders(source: Headers): Headers {
  const headers = new Headers()

  source.forEach((value, name) => {
    const lower = name.toLowerCase()
    if (
      lower.startsWith("x-amz-") ||
      lower.startsWith("x-bz-") ||
      lower === "set-cookie" ||
      lower === "server" ||
      lower === "x-powered-by" ||
      lower === "cache-control" ||
      lower === "expires" ||
      lower === "pragma"
    ) {
      return
    }
    headers.set(name, value)
  })

  headers.set("Cache-Control", IMMUTABLE_CACHE_CONTROL)
  headers.set("X-Content-Type-Options", "nosniff")
  headers.set("Access-Control-Allow-Origin", "*")
  headers.set("Access-Control-Expose-Headers", "ETag, Content-Length, Content-Type")

  return headers
}
