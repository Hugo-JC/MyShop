export const ALLOWED_PRIVATE_MIME_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
  "application/pdf",
])

export const PRIVATE_CACHE_CONTROL = "private, no-store"

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Range, If-None-Match, If-Modified-Since",
  "Access-Control-Max-Age": "86400",
}

export type PathValidationResult =
  | { ok: true; key: string }
  | { ok: false; status: 400 | 403; message: string }

/**
 * Validates that an incoming URL pathname strictly addresses an object
 * under `/myshop/` without traversal, encoded separator, or null-byte tricks.
 */
export function validateProxyObjectPath(rawPathname: string): PathValidationResult {
  if (!rawPathname || rawPathname.includes("\0")) {
    return { ok: false, status: 400, message: "Caminho invalido." }
  }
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
  if (
    segments.length < 4 ||
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    return { ok: false, status: 400, message: "Estrutura de chave de ficheiro invalida." }
  }
  if (!/^[a-zA-Z0-9._\-/]+$/.test(key)) {
    return { ok: false, status: 400, message: "Caracteres nao permitidos no caminho." }
  }
  return { ok: true, key }
}

export function normalizeTigrisEndpoint(endpoint: string | undefined): string {
  const fallback = "https://t3.storage.dev"
  const raw = (endpoint || "").trim().replace(/\/+$/, "")
  if (!raw) return fallback
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== "https:") return fallback
    return parsed.origin
  } catch {
    return fallback
  }
}

export function buildTigrisObjectUrl(input: {
  endpoint?: string
  bucket: string
  key: string
}): string {
  const baseEndpoint = normalizeTigrisEndpoint(input.endpoint)
  const cleanBucket = input.bucket.trim().replace(/^\/+|\/+$/g, "")
  const encodedKey = input.key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")
  const parsed = new URL(baseEndpoint)
  return `https://${cleanBucket}.${parsed.host}/${encodedKey}`
}

export function isAllowedPrivateContentType(rawContentType: string | null): boolean {
  if (!rawContentType) return false
  const mime = rawContentType.split(";")[0].trim().toLowerCase()
  return ALLOWED_PRIVATE_MIME_TYPES.has(mime)
}

export function sanitizePrivateResponseHeaders(source: Headers): Headers {
  const headers = new Headers()
  source.forEach((value, name) => {
    const lower = name.toLowerCase()
    if (
      lower.startsWith("x-amz-") ||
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
  headers.set("Cache-Control", PRIVATE_CACHE_CONTROL)
  headers.set("X-Content-Type-Options", "nosniff")
  headers.set("Referrer-Policy", "no-referrer")
  return headers
}
