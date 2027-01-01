export const PUBLIC_MEDIA_FOLDERS = new Set([
  "products",
  "brand",
  "hero",
  "editorial",
  "themes",
])

export const NESTED_MEDIA_FOLDERS = new Set([
  "products",
  "themes",
])

export const PRIVATE_ONLY_FOLDERS = new Set([
  "invoices",
  "digital",
  "documents",
])

export const ALLOWED_PUBLIC_IMAGE_MIME_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
])

const PUBLIC_IMAGE_EXT_MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
}

export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable"

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, If-None-Match, If-Modified-Since",
  "Access-Control-Max-Age": "86400",
}

export type PathValidationResult =
  | {
      ok: true
      key: string
      storeId: string
      folder: string
      entityId?: string
      filename: string
    }
  | { ok: false; status: 400 | 403; message: string }

/**
 * Validates that an incoming URL pathname strictly addresses a public catalog
 * image under either:
 * - `/myshop/<storeId>/<publicFolder>/<filename>` (4 segments)
 * - `/myshop/<storeId>/<nestedPublicFolder>/<entityId>/<filename>` (5 segments,
 *   e.g. `products/<productId>/<file>`, `products/staging/<file>`, `themes/<themeId>/<file>`)
 *
 * Blocks traversal, encoded separators, null bytes, unknown folders, and all
 * private-only folders (`invoices`, `digital`, `documents`).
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
    (segments.length !== 4 && segments.length !== 5) ||
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    return { ok: false, status: 400, message: "Estrutura de chave de ficheiro invalida." }
  }
  if (!/^[a-zA-Z0-9._\-/]+$/.test(key)) {
    return { ok: false, status: 400, message: "Caracteres nao permitidos no caminho." }
  }

  const storeId = segments[1]
  const normalizedFolder = segments[2].toLowerCase()
  if (
    PRIVATE_ONLY_FOLDERS.has(normalizedFolder) ||
    !PUBLIC_MEDIA_FOLDERS.has(normalizedFolder)
  ) {
    return {
      ok: false,
      status: 403,
      message:
        "Pasta restrita. Utilize um link assinado autenticado para aceder a este ficheiro.",
    }
  }

  if (segments.length === 5) {
    if (!NESTED_MEDIA_FOLDERS.has(normalizedFolder)) {
      return { ok: false, status: 400, message: "Subpasta nao permitida para este recurso." }
    }
    return {
      ok: true,
      key,
      storeId,
      folder: normalizedFolder,
      entityId: segments[3],
      filename: segments[4],
    }
  }

  return {
    ok: true,
    key,
    storeId,
    folder: normalizedFolder,
    filename: segments[3],
  }
}

function isDisallowedEndpointHost(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  const bare =
    lower.startsWith("[") && lower.endsWith("]") ? lower.slice(1, -1) : lower
  if (
    !bare ||
    bare === "localhost" ||
    bare === "127.0.0.1" ||
    bare === "::1" ||
    bare === "::" ||
    bare === "0.0.0.0" ||
    bare === "169.254.169.254" ||
    bare.endsWith(".internal") ||
    bare.endsWith(".local")
  ) {
    return true
  }
  if (bare.startsWith("fc") || bare.startsWith("fd") || bare.startsWith("fe80")) {
    return true
  }
  const ipv4Candidate = bare.startsWith("::ffff:") ? bare.slice(7) : bare
  return (
    /^0\./.test(ipv4Candidate) ||
    /^10\./.test(ipv4Candidate) ||
    /^127\./.test(ipv4Candidate) ||
    /^192\.168\./.test(ipv4Candidate) ||
    /^169\.254\./.test(ipv4Candidate) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ipv4Candidate) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ipv4Candidate)
  )
}

export function normalizeTigrisEndpoint(endpoint: string | undefined): string {
  const fallback = "https://t3.storage.dev"
  const raw = (endpoint || "").trim().replace(/\/+$/, "")
  if (!raw) return fallback
  try {
    const parsed = new URL(raw)
    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      isDisallowedEndpointHost(parsed.hostname)
    ) {
      return fallback
    }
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

export function isAllowedPublicImageContentType(rawContentType: string | null): boolean {
  if (!rawContentType) return false
  const mime = rawContentType.split(";")[0].trim().toLowerCase()
  return ALLOWED_PUBLIC_IMAGE_MIME_TYPES.has(mime)
}

/**
 * Resolves a safe public raster MIME type from S3 metadata, falling back to
 * the filename extension ONLY when Tigris returns a generic/missing MIME type
 * (common with browser presigned PUTs). Always blocks SVG, HTML, JS, XML, video.
 */
export function resolveSafePublicImageMimeType(
  rawContentType?: string | null,
  filename?: string | null
): string | null {
  const mime = rawContentType?.split(";")[0].trim().toLowerCase() || ""
  if (mime) {
    if (
      mime.includes("svg") ||
      mime.includes("html") ||
      mime.includes("xml") ||
      mime.includes("javascript") ||
      mime.startsWith("video/")
    ) {
      return null
    }
    if (mime === "image/jpg" || mime === "image/jpeg") return "image/jpeg"
    if (mime === "image/png") return "image/png"
    if (mime === "image/webp") return "image/webp"
    if (mime !== "application/octet-stream" && mime !== "binary/octet-stream") {
      return null
    }
  }

  if (!filename) return null
  const dot = filename.lastIndexOf(".")
  if (dot < 0) return null
  const ext = filename.slice(dot).toLowerCase()
  return PUBLIC_IMAGE_EXT_MIME[ext] ?? null
}

export function sanitizePublicImageHeaders(
  source: Headers,
  overrideContentType?: string
): Headers {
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
  if (overrideContentType) {
    headers.set("Content-Type", overrideContentType)
  }
  headers.set("Cache-Control", IMMUTABLE_CACHE_CONTROL)
  headers.set("X-Content-Type-Options", "nosniff")
  headers.set("Cross-Origin-Resource-Policy", "cross-origin")
  headers.set("Access-Control-Allow-Origin", "*")
  headers.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
  return headers
}
