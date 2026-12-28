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

const ALLOWED_FOLDERS = new Set([
  "products",
  "brand",
  "hero",
  "editorial",
  "themes",
  "invoices",
  "digital",
  "documents",
])

export type TigrisVisibility = "public" | "private"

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

export function buildTigrisPublicUrl(input: {
  publicUrl?: string
  endpoint: string
  bucket: string
  key: string
}): string {
  const cleanKey = input.key.replace(/^\/+/, "")
  const encodedKey = cleanKey
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")

  const customBase = normalizeTigrisPublicBaseUrl(input.publicUrl)
  if (customBase) {
    return `${customBase}/${encodedKey}`
  }

  const parsed = new URL(normalizeTigrisEndpoint(input.endpoint))
  const cleanBucket = input.bucket.trim().replace(/^\/+|\/+$/g, "")
  return `https://${cleanBucket}.${parsed.host}/${encodedKey}`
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

  const cacheKey = `${config.endpoint}|${config.region}|${config.accessKeyId}`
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
  headers: Record<string, string>
}> {
  const mimeCheck = isAllowedPresignMimeType(input.mimeType)
  if (!mimeCheck.ok) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, mimeCheck.message)
  }

  const safeFolder = sanitizeUploadFolder(input.folder)
  const maxBytes = getMaxUploadBytesForFolder(safeFolder)
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `O ficheiro excede o limite permitido de ${(maxBytes / (1024 * 1024)).toFixed(1)} MB para esta pasta.`
    )
  }

  const { client, config } = getTigrisS3Client()
  const visibility: TigrisVisibility = input.visibility ?? "public"
  const bucket =
    visibility === "private"
      ? config.privateBucket || config.bucket
      : config.publicBucket || config.bucket

  if (!bucket) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Bucket ${visibility === "private" ? "privado" : "público"} do Tigris não configurado.`
    )
  }

  const key = buildTigrisObjectKey({
    storeId: input.storeId,
    folder: safeFolder,
    filename: input.filename,
    ext: mimeCheck.ext,
  })

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: mimeCheck.mimeType,
    CacheControl:
      visibility === "public"
        ? "public, max-age=31536000, immutable"
        : "private, no-store",
  })

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: PRESIGN_PUT_TTL_SECONDS,
  })

  const publicUrl =
    visibility === "public"
      ? buildTigrisPublicUrl({
          publicUrl: config.fileUrl,
          endpoint: config.endpoint || DEFAULT_TIGRIS_ENDPOINT,
          bucket,
          key,
        })
      : key

  return {
    uploadUrl,
    publicUrl,
    key,
    bucket,
    expiresIn: PRESIGN_PUT_TTL_SECONDS,
    headers: {
      "Content-Type": mimeCheck.mimeType,
      "Cache-Control":
        visibility === "public"
          ? "public, max-age=31536000, immutable"
          : "private, no-store",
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
}): Promise<{ key: string; url: string; bucket: string }> {
  const { client, config } = getTigrisS3Client()
  const visibility: TigrisVisibility = input.visibility ?? "public"
  const bucket =
    visibility === "private"
      ? config.privateBucket || config.bucket
      : config.publicBucket || config.bucket

  if (!bucket) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Bucket do Tigris não configurado."
    )
  }

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      Body: input.buffer,
      ContentType: input.mimeType,
      CacheControl:
        visibility === "public"
          ? "public, max-age=31536000, immutable"
          : "private, no-store",
    })
  )

  const url =
    visibility === "public"
      ? buildTigrisPublicUrl({
          publicUrl: config.fileUrl,
          endpoint: config.endpoint || DEFAULT_TIGRIS_ENDPOINT,
          bucket,
          key: input.key,
        })
      : input.key

  return { key: input.key, url, bucket }
}
