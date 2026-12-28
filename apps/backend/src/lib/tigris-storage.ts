import crypto from "node:crypto"
import {
  PutObjectCommand,
  GetObjectCommand,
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

export const PUBLIC_MEDIA_FOLDERS = new Set([
  "products",
  "brand",
  "hero",
  "editorial",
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

export const ALLOWED_PUBLIC_IMAGE_MIME_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
])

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

export function buildTigrisObjectKey(input: {
  storeId: string
  folder: string
  filename: string
  ext: string
}): string {
  const safeStoreId = sanitizePathSegment(input.storeId, 96)
  if (!safeStoreId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Identificador de loja inválido para armazenamento."
    )
  }
  const safeFolder = sanitizeUploadFolder(input.folder)
  const safeBase =
    sanitizePathSegment(input.filename.replace(/\.[^.]+$/, ""), 64) || "asset"
  const safeExt = sanitizePathSegment(input.ext, 8) || "webp"
  const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeBase}.${safeExt}`
  return `myshop/${safeStoreId}/${safeFolder}/${uniqueName}`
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
  if (customBase) {
    return `${customBase}/${encodedKey}`
  }

  if (input.proxyMode === "custom-domain") {
    // Fallback safely to backend proxy if custom domain was malformed
    return `/media/${encodedKey}`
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
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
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
}): Promise<TigrisReadObjectResult> {
  if (
    !input.key ||
    !input.key.startsWith("myshop/") ||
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
  const bucket = config.privateBucket || config.bucket
  if (!bucket) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Bucket privado do Tigris nao configurado."
    )
  }

  let parsedIfModifiedSince: Date | undefined
  if (input.ifModifiedSince) {
    const dt = new Date(input.ifModifiedSince)
    if (!Number.isNaN(dt.getTime())) {
      parsedIfModifiedSince = dt
    }
  }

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
      return { status: 404 }
    }
    throw err
  }
}
