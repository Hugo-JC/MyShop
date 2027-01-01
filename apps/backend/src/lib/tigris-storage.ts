import { AsyncLocalStorage } from "node:async_hooks"
import crypto from "node:crypto"
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { MedusaError } from "@medusajs/framework/utils"
import { getStorageConfig } from "./env"
import {
  ALLOWED_RASTER_MIME_EXTENSIONS,
  getMaxUploadBytesForFolder,
} from "./media-validation"

export const DEFAULT_TIGRIS_ENDPOINT = "https://t3.storage.dev"
export const DEFAULT_TIGRIS_REGION = "auto"
export const PRESIGN_PUT_TTL_SECONDS = 300
export const PRESIGN_GET_TTL_SECONDS = 300

export const STAGING_ENTITY_SEGMENT = "staging"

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

const ALLOWED_FOLDERS = new Set([
  ...PUBLIC_MEDIA_FOLDERS,
  ...PRIVATE_ONLY_FOLDERS,
])

export type ActiveUploadContext = {
  storeId: string
  folder?: string
  entityId?: string
}

const uploadContextStorage = new AsyncLocalStorage<ActiveUploadContext>()

export function runWithUploadContext<T>(
  context: ActiveUploadContext,
  fn: () => T
): T {
  return uploadContextStorage.run(context, fn)
}

export function getActiveUploadContext(): ActiveUploadContext | undefined {
  return uploadContextStorage.getStore()
}

export const ALLOWED_PUBLIC_IMAGE_MIME_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/png",
])

const PUBLIC_IMAGE_EXT_MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
}

export type TigrisVisibility = "public" | "private"
export type TigrisProxyMode = "custom-domain" | "backend-proxy" | "direct-public" | "local"

export function isPublicMediaFolder(folder: string): boolean {
  return PUBLIC_MEDIA_FOLDERS.has(sanitizePathSegment(folder, 32))
}

export function isAllowedPublicImageContentType(rawContentType?: string | null): boolean {
  if (!rawContentType) return false
  const mime = rawContentType.split(";")[0].trim().toLowerCase()
  return ALLOWED_PUBLIC_IMAGE_MIME_TYPES.has(mime)
}

/**
 * Resolves a safe public raster MIME type from S3 metadata, falling back to
 * the filename extension ONLY when S3 returns a generic/missing MIME type
 * (common with presigned browser PUTs). Always blocks SVG, HTML, JS, XML, video.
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

/**
 * Returns deduplicated Tigris bucket candidates so objects saved to either
 * TIGRIS_PUBLIC_BUCKET, TIGRIS_PRIVATE_BUCKET, or TIGRIS_BUCKET are always
 * found by reads and deletes regardless of visibility env mismatches.
 */
export function resolveTigrisCandidateBuckets(config: {
  privateBucket?: string | null
  publicBucket?: string | null
  bucket?: string | null
  preferPublic?: boolean
}): string[] {
  const ordered = config.preferPublic
    ? [config.publicBucket, config.privateBucket, config.bucket]
    : [config.privateBucket, config.publicBucket, config.bucket]

  return Array.from(
    new Set(
      ordered
        .map((b) => (typeof b === "string" ? b.trim() : ""))
        .filter(Boolean)
    )
  )
}

function isDisallowedEndpointHost(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "0.0.0.0" ||
    lower === "169.254.169.254" ||
    lower.endsWith(".internal") ||
    lower.endsWith(".local")
  ) {
    return true
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true
  }
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)) {
    return true
  }
  return false
}

export function normalizeTigrisEndpoint(rawEndpoint?: string | null): string {
  const trimmed = rawEndpoint?.trim()
  if (!trimmed) {
    return DEFAULT_TIGRIS_ENDPOINT
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "TIGRIS_ENDPOINT inválido."
    )
  }
  if (parsed.protocol !== "https:") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "TIGRIS_ENDPOINT deve utilizar HTTPS."
    )
  }
  if (parsed.username || parsed.password || isDisallowedEndpointHost(parsed.hostname)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "TIGRIS_ENDPOINT aponta para um endereço não permitido."
    )
  }
  return parsed.origin
}

export function normalizeTigrisPublicBaseUrl(rawUrl?: string | null): string | undefined {
  const trimmed = rawUrl?.trim()
  if (!trimmed) return undefined
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== "https:") return undefined
    if (parsed.username || parsed.password || isDisallowedEndpointHost(parsed.hostname)) {
      return undefined
    }
    return trimmed.replace(/\/+$/, "")
  } catch {
    return undefined
  }
}

function normalizeBackendProxyBaseUrl(rawUrl?: string | null): string | undefined {
  const trimmed = rawUrl?.trim()
  if (!trimmed) return "/media"
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("..") || trimmed.includes("\\")) {
      return "/media"
    }
    return trimmed.replace(/\/+$/, "") || "/media"
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.username || parsed.password) return "/media"
    const isLocalDev =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    if (parsed.protocol !== "https:" && !isLocalDev) {
      return "/media"
    }
    if (parsed.protocol === "https:" && isDisallowedEndpointHost(parsed.hostname)) {
      return "/media"
    }
    return trimmed.replace(/\/+$/, "")
  } catch {
    return "/media"
  }
}

export function sanitizePathSegment(raw: string, maxLen = 64): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen)
}

export function sanitizeUploadFolder(rawFolder?: string | null): string {
  const clean = sanitizePathSegment(rawFolder || "products", 32)
  return ALLOWED_FOLDERS.has(clean) ? clean : "products"
}

export function sanitizeEntityId(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== "string") return undefined
  const clean = sanitizePathSegment(raw, 96)
  if (!clean || clean === "." || clean === "..") return undefined
  return clean
}

const GENERIC_ASSET_BASENAMES = new Set([
  "asset",
  "image",
  "imagem",
  "img",
  "file",
  "photo",
  "foto",
  "upload",
  "blob",
])

function resolveSemanticBaseName(rawFilename: string, folder: string): string {
  const withoutExt = rawFilename.replace(/\.[^.]+$/, "")
  const safe = sanitizePathSegment(withoutExt, 64)
  if (safe && !GENERIC_ASSET_BASENAMES.has(safe)) {
    return safe
  }
  if (folder === "hero") return "hero"
  if (folder === "brand") return "logo"
  if (folder === "editorial") return "editorial"
  if (folder === "themes") return "theme"
  if (folder === "products") return "product"
  return safe || "asset"
}

export function createShortCacheHash(length = 8): string {
  return crypto.randomBytes(Math.ceil(length / 2)).toString("hex").slice(0, length)
}

export function buildTigrisObjectKey(input: {
  storeId: string
  folder: string
  entityId?: string | null
  filename: string
  ext: string
  hash?: string
  /** @deprecated Kept for call-site compatibility; semantic + short hash is always used. */
  sizeBytes?: number
}): string {
  const safeStoreId = sanitizePathSegment(input.storeId, 96)
  if (!safeStoreId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Identificador de loja inválido para armazenamento."
    )
  }
  const safeFolder = sanitizeUploadFolder(input.folder)
  const safeBase = resolveSemanticBaseName(input.filename, safeFolder)
  const safeExt = sanitizePathSegment(input.ext, 8) || "webp"
  const rawHash = input.hash ? sanitizePathSegment(input.hash, 16) : ""
  const shortHash = rawHash || createShortCacheHash(8)
  const objectFilename = `${safeBase}-${shortHash}.${safeExt}`

  if (NESTED_MEDIA_FOLDERS.has(safeFolder)) {
    const safeEntityId =
      sanitizeEntityId(input.entityId) ??
      (safeFolder === "products" ? STAGING_ENTITY_SEGMENT : undefined)
    if (safeEntityId) {
      return `myshop/${safeStoreId}/${safeFolder}/${safeEntityId}/${objectFilename}`
    }
  }

  return `myshop/${safeStoreId}/${safeFolder}/${objectFilename}`
}

export function buildTigrisMediaUrl(input: {
  publicUrl?: string
  endpoint: string
  bucket: string
  key: string
  proxyMode?: TigrisProxyMode
}): string {
  const cleanKey = input.key.replace(/^\/+/, "")
  const encodedKey = cleanKey
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")

  if (input.proxyMode === "backend-proxy") {
    const proxyBase = normalizeBackendProxyBaseUrl(input.publicUrl) || "/media"
    return `${proxyBase}/${encodedKey}`
  }

  const customBase = normalizeTigrisPublicBaseUrl(input.publicUrl)
  if (input.proxyMode === "custom-domain") {
    const normalizedCustom = customBase?.replace(/\/media$/i, "")
    if (normalizedCustom) {
      return `${normalizedCustom}/${encodedKey}`
    }
    // Fallback safely to backend proxy if custom domain was malformed
    return `/media/${encodedKey}`
  }

  if (customBase) {
    return `${customBase}/${encodedKey}`
  }

  const parsed = new URL(normalizeTigrisEndpoint(input.endpoint))
  const cleanBucket = input.bucket.trim().replace(/^\/+|\/+$/g, "")
  return `https://${cleanBucket}.${parsed.host}/${encodedKey}`
}

export function buildTigrisPublicUrl(input: {
  publicUrl?: string
  endpoint: string
  bucket: string
  key: string
  proxyMode?: TigrisProxyMode
}): string {
  return buildTigrisMediaUrl(input)
}

export function isKeyOwnedByStore(key: string, storeId: string): boolean {
  if (!key || !storeId) return false
  if (key.includes("..") || key.includes("\\") || key.includes("\0")) return false
  const expectedPrefix = `myshop/${sanitizePathSegment(storeId, 96)}/`
  return key.startsWith(expectedPrefix)
}

/**
 * Extracts a safe `myshop/<storeId>/<folder>/<filename>` (4 segments) or
 * `myshop/<storeId>/<folder>/<entityId>/<filename>` (5 segments, e.g.
 * `products/<productId>/<file>` or `themes/<themeId>/<file>`) object key
 * from any supported media URL or raw key. Returns null for invalid/external URLs.
 */
export function extractTigrisKeyFromUrl(
  rawUrlOrKey?: string | null
): string | null {
  if (!rawUrlOrKey || typeof rawUrlOrKey !== "string") return null
  const trimmed = rawUrlOrKey.trim()
  if (!trimmed) return null
  if (/%2e|%2f|%5c|%00/i.test(trimmed)) return null

  let candidatePath = trimmed
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      candidatePath = new URL(trimmed).pathname
    } catch {
      return null
    }
  } else {
    candidatePath = trimmed.split("?")[0].split("#")[0]
  }

  let decoded: string
  try {
    decoded = decodeURIComponent(candidatePath)
  } catch {
    return null
  }

  if (
    decoded.includes("..") ||
    decoded.includes("\\") ||
    decoded.includes("\0") ||
    decoded.includes("//")
  ) {
    return null
  }

  const normalized = decoded.replace(/^\/+/, "")
  const marker = "myshop/"
  const idx =
    normalized.startsWith(marker)
      ? 0
      : normalized.indexOf(`/${marker}`) >= 0
        ? normalized.indexOf(`/${marker}`) + 1
        : -1

  if (idx < 0) return null

  const key = normalized.slice(idx)
  const parts = key.split("/")
  if (parts[0] !== "myshop") return null
  if (parts.some((segment) => !segment || segment === "." || segment === "..")) {
    return null
  }

  const folder = sanitizePathSegment(parts[2], 32)
  if (!ALLOWED_FOLDERS.has(folder)) return null

  if (parts.length === 4) {
    return key
  }
  if (parts.length === 5 && NESTED_MEDIA_FOLDERS.has(folder)) {
    return key
  }

  return null
}

export function isAllowedPresignMimeType(rawMime: string): {
  ok: true
  mimeType: string
  ext: string
} | { ok: false; message: string } {
  const normalized = rawMime.trim().toLowerCase()
  if (normalized.includes("svg")) {
    return {
      ok: false,
      message: "Upload de ficheiros SVG bloqueado por segurança. Utilize PNG, JPG ou WebP.",
    }
  }
  if (normalized.startsWith("video/")) {
    return {
      ok: false,
      message: "Upload de vídeos bloqueado. Utilize links externos (YouTube, Vimeo, TikTok ou Instagram).",
    }
  }
  const ext = ALLOWED_RASTER_MIME_EXTENSIONS[normalized]
  if (!ext) {
    return {
      ok: false,
      message: "Tipo de imagem não suportado. Utilize PNG, JPG ou WebP.",
    }
  }
  const canonical = normalized === "image/jpg" ? "image/jpeg" : normalized
  return { ok: true, mimeType: canonical, ext }
}

let cachedS3Client: {
  cacheKey: string
  client: S3Client
} | null = null

export function getTigrisS3Client(): {
  client: S3Client
  config: ReturnType<typeof getStorageConfig>
} {
  const config = getStorageConfig()
  if (
    !config.configured ||
    config.provider !== "tigris" ||
    !config.accessKeyId ||
    !config.secretAccessKey ||
    !config.endpoint
  ) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Tigris Storage não está configurado neste ambiente."
    )
  }

  const cacheKey = `${config.endpoint}|${config.region}|${config.accessKeyId}|${config.forcePathStyle}`
  if (!cachedS3Client || cachedS3Client.cacheKey !== cacheKey) {
    cachedS3Client = {
      cacheKey,
      client: new S3Client({
        endpoint: config.endpoint,
        region: config.region || DEFAULT_TIGRIS_REGION,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
        forcePathStyle: config.forcePathStyle,
        // Required for AWS SDK v3.729+ so browser presigned PUT URLs do not
        // include x-amz-checksum-crc32 / x-amz-sdk-checksum-algorithm params
        // that break Tigris CORS preflight and signatures.
        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED",
      }),
    }
  }

  return { client: cachedS3Client.client, config }
}

export async function createTigrisPresignedPutUrl(input: {
  storeId: string
  folder: string
  entityId?: string | null
  filename: string
  mimeType: string
  sizeBytes: number
  visibility?: TigrisVisibility
}): Promise<{
  uploadUrl: string
  publicUrl: string
  key: string
  bucket: string
  expiresIn: number
  proxyMode: TigrisProxyMode
  headers: Record<string, string>
}> {
  const mimeCheck = isAllowedPresignMimeType(input.mimeType)
  if (!mimeCheck.ok) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, mimeCheck.message)
  }

  const safeFolder = sanitizeUploadFolder(input.folder)
  const requestedVisibility: TigrisVisibility = input.visibility ?? "public"
  if (requestedVisibility === "public" && PRIVATE_ONLY_FOLDERS.has(safeFolder)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Esta pasta e estritamente privada e nao pode ser exposta publicamente."
    )
  }

  const maxBytes = getMaxUploadBytesForFolder(safeFolder)
  if (
    !Number.isInteger(input.sizeBytes) ||
    input.sizeBytes <= 0 ||
    input.sizeBytes > maxBytes
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `O ficheiro excede o limite permitido de ${(maxBytes / (1024 * 1024)).toFixed(1)} MB para esta pasta.`
    )
  }

  const { client, config } = getTigrisS3Client()
  const usePrivateBucket =
    requestedVisibility === "private" || config.visibility === "private"
  const bucket = usePrivateBucket
    ? config.privateBucket || config.bucket
    : config.publicBucket || config.bucket

  if (!bucket) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Bucket ${usePrivateBucket ? "privado" : "publico"} do Tigris nao configurado.`
    )
  }

  const key = buildTigrisObjectKey({
    storeId: input.storeId,
    folder: safeFolder,
    entityId: input.entityId,
    filename: input.filename,
    ext: mimeCheck.ext,
  })

  // Keep signed headers minimal (Content-Type only) so browser presigned PUT
  // requests pass Tigris CORS preflight without signature mismatches.
  // Cache-Control is applied by the public proxy GET response instead.
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: mimeCheck.mimeType,
  })

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: PRESIGN_PUT_TTL_SECONDS,
  })

  const publicUrl =
    requestedVisibility === "public"
      ? buildTigrisMediaUrl({
          publicUrl: config.fileUrl,
          endpoint: config.endpoint || DEFAULT_TIGRIS_ENDPOINT,
          bucket,
          key,
          proxyMode: config.proxyMode,
        })
      : key

  return {
    uploadUrl,
    publicUrl,
    key,
    bucket,
    expiresIn: PRESIGN_PUT_TTL_SECONDS,
    proxyMode: config.proxyMode,
    headers: {
      "Content-Type": mimeCheck.mimeType,
    },
  }
}

export async function createTigrisPresignedGetUrl(input: {
  key: string
  storeId: string
  expiresInSeconds?: number
}): Promise<{ url: string; expiresIn: number }> {
  if (!isKeyOwnedByStore(input.key, input.storeId)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Acesso negado a este ficheiro privado."
    )
  }
  const { client, config } = getTigrisS3Client()
  const bucket = config.privateBucket || config.bucket
  if (!bucket) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Bucket privado do Tigris não configurado."
    )
  }

  const ttl = Math.min(Math.max(input.expiresInSeconds ?? PRESIGN_GET_TTL_SECONDS, 60), 900)
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: input.key,
  })
  const url = await getSignedUrl(client, command, { expiresIn: ttl })
  return { url, expiresIn: ttl }
}

export async function uploadBufferToTigris(input: {
  key: string
  buffer: Buffer
  mimeType: string
  visibility?: TigrisVisibility
}): Promise<{ key: string; url: string; bucket: string; proxyMode: TigrisProxyMode }> {
  const { client, config } = getTigrisS3Client()
  const requestedVisibility: TigrisVisibility = input.visibility ?? "public"
  const usePrivateBucket =
    requestedVisibility === "private" || config.visibility === "private"
  const bucket = usePrivateBucket
    ? config.privateBucket || config.bucket
    : config.publicBucket || config.bucket

  if (!bucket) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Bucket do Tigris nao configurado."
    )
  }

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      Body: input.buffer,
      ContentType: input.mimeType,
      CacheControl:
        requestedVisibility === "public"
          ? "public, max-age=31536000, immutable"
          : "private, no-store",
    })
  )

  const url =
    requestedVisibility === "public"
      ? buildTigrisMediaUrl({
          publicUrl: config.fileUrl,
          endpoint: config.endpoint || DEFAULT_TIGRIS_ENDPOINT,
          bucket,
          key: input.key,
          proxyMode: config.proxyMode,
        })
      : input.key

  return { key: input.key, url, bucket, proxyMode: config.proxyMode }
}

export type TigrisReadObjectResult =
  | { status: 404 }
  | { status: 304; etag?: string; lastModified?: string }
  | {
      status: 200 | 206
      body: Uint8Array
      contentType?: string
      contentLength?: number
      etag?: string
      lastModified?: string
      contentRange?: string
      acceptRanges?: string
    }

export async function readObjectFromTigris(input: {
  key: string
  ifNoneMatch?: string
  ifModifiedSince?: string
  range?: string
  headOnly?: boolean
  allowRootKey?: boolean
}): Promise<TigrisReadObjectResult> {
  const isSafeFlatRootKey =
    Boolean(input.allowRootKey) &&
    !input.key.includes("/") &&
    /^[a-zA-Z0-9._-]+$/.test(input.key) &&
    input.key !== "." &&
    input.key !== ".."
  const isValidPrefix = input.key.startsWith("myshop/") || isSafeFlatRootKey

  if (
    !input.key ||
    !isValidPrefix ||
    input.key.includes("..") ||
    input.key.includes("\\") ||
    input.key.includes("\0")
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Chave de objeto Tigris invalida."
    )
  }

  const { client, config } = getTigrisS3Client()
  const buckets = resolveTigrisCandidateBuckets({
    privateBucket: config.privateBucket,
    publicBucket: config.publicBucket,
    bucket: config.bucket,
    preferPublic: config.visibility === "public",
  })
  if (buckets.length === 0) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Bucket do Tigris nao configurado."
    )
  }

  let parsedIfModifiedSince: Date | undefined
  if (input.ifModifiedSince) {
    const dt = new Date(input.ifModifiedSince)
    if (!Number.isNaN(dt.getTime())) {
      parsedIfModifiedSince = dt
    }
  }

  let lastError: unknown = null
  for (const bucket of buckets) {
    try {
      const output = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: input.key,
          IfNoneMatch: input.ifNoneMatch || undefined,
          IfModifiedSince: parsedIfModifiedSince,
          Range: input.range || undefined,
        })
      )

      const statusCode = output.$metadata?.httpStatusCode === 206 ? 206 : 200
      const bytes =
        input.headOnly || !output.Body
          ? new Uint8Array(0)
          : await output.Body.transformToByteArray()

      return {
        status: statusCode,
        body: bytes,
        contentType: output.ContentType,
        contentLength: output.ContentLength,
        etag: output.ETag,
        lastModified: output.LastModified?.toUTCString(),
        contentRange: output.ContentRange,
        acceptRanges: output.AcceptRanges,
      }
    } catch (err: unknown) {
      const meta = err as {
        name?: string
        Code?: string
        $metadata?: { httpStatusCode?: number }
      }
      const statusCode = meta?.$metadata?.httpStatusCode
      const code = meta?.Code || meta?.name
      if (statusCode === 304 || code === "NotModified") {
        return { status: 304 }
      }
      if (statusCode === 404 || code === "NoSuchKey" || code === "NotFound") {
        continue
      }
      lastError = err
    }
  }

  if (lastError) {
    throw lastError
  }
  return { status: 404 }
}

export async function deleteObjectFromTigris(input: {
  key: string
  storeId: string
}): Promise<{ deleted: boolean; key: string; bucket: string }> {
  if (!isKeyOwnedByStore(input.key, input.storeId)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Nao tem permissao para eliminar este ficheiro."
    )
  }

  const { client, config } = getTigrisS3Client()
  const buckets = resolveTigrisCandidateBuckets({
    privateBucket: config.privateBucket,
    publicBucket: config.publicBucket,
    bucket: config.bucket,
    preferPublic: config.visibility === "public",
  })
  if (buckets.length === 0) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Bucket do Tigris nao configurado."
    )
  }

  let deletedAny = false
  let lastBucket = buckets[0]
  let lastError: unknown = null

  for (const bucket of buckets) {
    lastBucket = bucket
    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: input.key,
        })
      )
      deletedAny = true
    } catch (err: unknown) {
      const meta = err as {
        name?: string
        Code?: string
        $metadata?: { httpStatusCode?: number }
      }
      const statusCode = meta?.$metadata?.httpStatusCode
      const code = meta?.Code || meta?.name
      if (statusCode === 404 || code === "NoSuchKey" || code === "NotFound") {
        continue
      }
      lastError = err
    }
  }

  if (!deletedAny && lastError) {
    throw lastError
  }
  return { deleted: deletedAny, key: input.key, bucket: lastBucket }
}

/**
 * Copies an object inside Tigris (e.g. from `products/staging/` to
 * `products/<product_id>/` or between stores when a product is reassigned) and
 * deletes the source key ONLY after the copy succeeds.
 */
export async function moveObjectInTigris(input: {
  sourceKey: string
  sourceStoreId: string
  targetKey: string
  targetStoreId: string
}): Promise<{ moved: boolean; url: string; key: string; bucket: string } | null> {
  if (
    !isKeyOwnedByStore(input.sourceKey, input.sourceStoreId) ||
    !isKeyOwnedByStore(input.targetKey, input.targetStoreId)
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Operacao de movimentacao de ficheiro fora do ambito da loja."
    )
  }

  const { client, config } = getTigrisS3Client()
  const buckets = resolveTigrisCandidateBuckets({
    privateBucket: config.privateBucket,
    publicBucket: config.publicBucket,
    bucket: config.bucket,
    preferPublic: config.visibility === "public",
  })
  if (buckets.length === 0) {
    return null
  }

  if (input.sourceKey === input.targetKey) {
    const primaryBucket = buckets[0]
    return {
      moved: false,
      key: input.targetKey,
      bucket: primaryBucket,
      url: buildTigrisMediaUrl({
        publicUrl: config.fileUrl,
        endpoint: config.endpoint || DEFAULT_TIGRIS_ENDPOINT,
        bucket: primaryBucket,
        key: input.targetKey,
        proxyMode: config.proxyMode,
      }),
    }
  }

  const encodedSource = input.sourceKey
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")

  for (const bucket of buckets) {
    try {
      await client.send(
        new CopyObjectCommand({
          Bucket: bucket,
          Key: input.targetKey,
          CopySource: `${bucket}/${encodedSource}`,
          MetadataDirective: "COPY",
        })
      )
      await client
        .send(
          new DeleteObjectCommand({
            Bucket: bucket,
            Key: input.sourceKey,
          })
        )
        .catch(() => {
          // Best-effort cleanup of source after copy succeeded
        })

      return {
        moved: true,
        key: input.targetKey,
        bucket,
        url: buildTigrisMediaUrl({
          publicUrl: config.fileUrl,
          endpoint: config.endpoint || DEFAULT_TIGRIS_ENDPOINT,
          bucket,
          key: input.targetKey,
          proxyMode: config.proxyMode,
        }),
      }
    } catch (err: unknown) {
      const meta = err as {
        name?: string
        Code?: string
        $metadata?: { httpStatusCode?: number }
      }
      const statusCode = meta?.$metadata?.httpStatusCode
      const code = meta?.Code || meta?.name
      if (statusCode === 404 || code === "NoSuchKey" || code === "NotFound") {
        continue
      }
      throw err
    }
  }

  return null
}

/**
 * Deletes every object inside `myshop/<storeId>/` when a store is permanently
 * removed. Bounded to at most 20 pages (20,000 objects) per run so a huge store
 * cannot block the request indefinitely.
 */
export async function deleteStorePrefixFromTigris(input: {
  storeId: string
  maxPages?: number
}): Promise<{ deletedCount: number; prefix: string; truncated: boolean }> {
  const safeStoreId = sanitizePathSegment(input.storeId, 96)
  if (!safeStoreId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Identificador de loja invalido para limpeza de armazenamento."
    )
  }

  const prefix = `myshop/${safeStoreId}/`
  const { client, config } = getTigrisS3Client()
  const buckets = Array.from(
    new Set(
      [config.privateBucket, config.publicBucket, config.bucket].filter(
        (b): b is string => Boolean(b && b.trim())
      )
    )
  )
  if (buckets.length === 0) {
    return { deletedCount: 0, prefix, truncated: false }
  }

  const maxPages = Math.min(Math.max(input.maxPages ?? 20, 1), 50)
  let deletedCount = 0
  let truncated = false

  for (const bucket of buckets) {
    let continuationToken: string | undefined
    let page = 0

    do {
      const listed = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: prefix,
          MaxKeys: 1000,
          ContinuationToken: continuationToken,
        })
      )

      const keys = (listed.Contents ?? [])
        .map((obj) => obj.Key)
        .filter((key): key is string => Boolean(key && key.startsWith(prefix)))

      if (keys.length > 0) {
        const result = await client.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: {
              Objects: keys.map((Key) => ({ Key })),
              Quiet: true,
            },
          })
        )
        const errorCount = result.Errors?.length ?? 0
        deletedCount += Math.max(0, keys.length - errorCount)
      }

      continuationToken = listed.IsTruncated
        ? listed.NextContinuationToken
        : undefined
      page += 1
    } while (continuationToken && page < maxPages)

    if (continuationToken) {
      truncated = true
    }
  }

  return { deletedCount, prefix, truncated }
}
