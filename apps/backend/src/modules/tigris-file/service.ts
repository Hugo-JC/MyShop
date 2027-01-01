import { PassThrough } from "node:stream"
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import type {
  Logger,
  ProviderDeleteFileDTO,
  ProviderFileResultDTO,
  ProviderGetFileDTO,
  ProviderGetPresignedUploadUrlDTO,
  ProviderUploadFileDTO,
  ProviderUploadStreamDTO,
} from "@medusajs/framework/types"
import { AbstractFileProviderService, MedusaError } from "@medusajs/framework/utils"
import {
  ALLOWED_RASTER_MIME_EXTENSIONS,
  getMaxUploadBytesForFolder,
} from "../../lib/media-validation"
import {
  buildTigrisMediaUrl,
  buildTigrisObjectKey,
  DEFAULT_TIGRIS_ENDPOINT,
  DEFAULT_TIGRIS_REGION,
  extractTigrisKeyFromUrl,
  getActiveUploadContext,
  isPublicMediaFolder,
  resolveTigrisCandidateBuckets,
  STAGING_ENTITY_SEGMENT,
  type TigrisProxyMode,
} from "../../lib/tigris-storage"

export type TigrisFileProviderOptions = {
  file_url: string
  access_key_id: string
  secret_access_key: string
  region?: string
  bucket: string
  private_bucket?: string
  public_bucket?: string
  endpoint?: string
  proxy_mode?: TigrisProxyMode
  download_file_duration?: number
  additional_client_config?: Record<string, unknown>
}

type InjectedDependencies = {
  logger?: Logger
}

function decodeContent(content: string, mimeType?: string): Buffer {
  const decodedBase64 = Buffer.from(content, "base64")
  if (decodedBase64.toString("base64") === content) {
    return decodedBase64
  }
  const isTextContent =
    mimeType?.startsWith("text/") ||
    mimeType?.includes("csv") ||
    mimeType?.includes("json") ||
    mimeType?.includes("xml")
  return isTextContent
    ? Buffer.from(content, "utf8")
    : Buffer.from(content, "binary")
}

function resolveExtension(filename: string, mimeType?: string): string {
  const normalizedMime = (mimeType || "").split(";")[0].trim().toLowerCase()
  if (normalizedMime && ALLOWED_RASTER_MIME_EXTENSIONS[normalizedMime]) {
    return ALLOWED_RASTER_MIME_EXTENSIONS[normalizedMime]
  }
  const dot = filename.lastIndexOf(".")
  if (dot >= 0 && dot < filename.length - 1) {
    const ext = filename.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "")
    if (ext) return ext.slice(0, 8)
  }
  return "webp"
}

function assertSafePublicUploadMime(mimeType?: string, filename?: string): void {
  const mime = (mimeType || "").split(";")[0].trim().toLowerCase()
  const lowerName = (filename || "").toLowerCase()
  if (mime.includes("svg") || lowerName.endsWith(".svg") || lowerName.endsWith(".svgz")) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Upload de ficheiros SVG bloqueado por seguranca. Utilize PNG, JPG ou WebP."
    )
  }
  if (mime.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi|m4v|3gp)$/i.test(lowerName)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Upload de videos bloqueado. Utilize links externos (YouTube, Vimeo, TikTok ou Instagram)."
    )
  }
}

/**
 * Multi-tenant Tigris S3-compatible File Provider for Medusa v2.
 *
 * Guarantees:
 * - Never writes new uploads to the bucket root.
 * - Uses `myshop/<store_id>/products/<product_id|staging>/<name>-<hash>.<ext>`
 *   (or flat 4-segment `myshop/<store_id>/<folder>/<name>-<hash>.<ext>` for
 *   hero/brand/editorial/themes/private folders).
 * - Never sends ACL headers (compatible with private Tigris buckets).
 * - Serves public image URLs via the configured Cloudflare Worker domain
 *   (`TIGRIS_PUBLIC_URL`) or backend `/media` fallback.
 */
class TigrisFileProviderService extends AbstractFileProviderService {
  static identifier = "s3"

  protected readonly config_: {
    fileUrl: string
    bucket: string
    privateBucket?: string
    publicBucket?: string
    region: string
    endpoint: string
    proxyMode: TigrisProxyMode
    downloadFileDuration: number
  }
  protected readonly client_: S3Client
  protected readonly logger_?: Logger

  constructor(
    container: InjectedDependencies,
    options: TigrisFileProviderOptions
  ) {
    super()
    if (!options.access_key_id || !options.secret_access_key || !options.bucket) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Credenciais e bucket Tigris sao obrigatorios para o provedor tigris-file."
      )
    }

    const endpoint = (options.endpoint || DEFAULT_TIGRIS_ENDPOINT).replace(/\/+$/, "")
    this.config_ = {
      fileUrl: (options.file_url || "/media").replace(/\/+$/, ""),
      bucket: options.bucket,
      privateBucket: options.private_bucket || options.bucket,
      publicBucket: options.public_bucket || options.bucket,
      region: options.region || DEFAULT_TIGRIS_REGION,
      endpoint,
      proxyMode: options.proxy_mode ?? "backend-proxy",
      downloadFileDuration: options.download_file_duration ?? 300,
    }
    this.logger_ = container.logger
    this.client_ = new S3Client({
      region: this.config_.region,
      endpoint: this.config_.endpoint,
      credentials: {
        accessKeyId: options.access_key_id,
        secretAccessKey: options.secret_access_key,
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      ...(options.additional_client_config ?? {}),
    })
  }

  protected resolveObjectKey(rawFilename: string, mimeType?: string): string {
    const existingScopedKey = extractTigrisKeyFromUrl(rawFilename)
    if (existingScopedKey) {
      return existingScopedKey
    }

    const ctx = getActiveUploadContext()
    if (!ctx?.storeId) {
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        "Escolha uma loja ativa antes de enviar imagens para o armazenamento."
      )
    }

    const folder = ctx.folder || "products"
    const entityId =
      ctx.entityId || (folder === "products" ? STAGING_ENTITY_SEGMENT : undefined)
    const ext = resolveExtension(rawFilename, mimeType)

    return buildTigrisObjectKey({
      storeId: ctx.storeId,
      folder,
      entityId,
      filename: rawFilename,
      ext,
    })
  }

  protected resolveTargetBucket(key: string): string {
    const parts = key.split("/")
    const folder = parts[2] || "products"
    if (isPublicMediaFolder(folder)) {
      return this.config_.publicBucket || this.config_.bucket
    }
    return this.config_.privateBucket || this.config_.bucket
  }

  protected resolveCacheControl(key: string): string {
    const parts = key.split("/")
    const folder = parts[2] || "products"
    return isPublicMediaFolder(folder)
      ? "public, max-age=31536000, immutable"
      : "private, no-store"
  }

  protected resolveReturnedUrl(key: string, bucket: string): string {
    const parts = key.split("/")
    const folder = parts[2] || "products"
    if (!isPublicMediaFolder(folder)) {
      return key
    }
    return buildTigrisMediaUrl({
      publicUrl: this.config_.fileUrl,
      endpoint: this.config_.endpoint,
      bucket,
      key,
      proxyMode: this.config_.proxyMode,
    })
  }

  async upload(file: ProviderUploadFileDTO): Promise<ProviderFileResultDTO> {
    if (!file?.filename) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Nome do ficheiro ausente.")
    }
    assertSafePublicUploadMime(file.mimeType, file.filename)

    const key = this.resolveObjectKey(file.filename, file.mimeType)
    const bucket = this.resolveTargetBucket(key)
    const body = decodeContent(file.content, file.mimeType)
    const folder = key.split("/")[2] || "products"
    const maxBytes = getMaxUploadBytesForFolder(folder)
    if (body.length > maxBytes) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `O ficheiro excede o limite permitido de ${(maxBytes / (1024 * 1024)).toFixed(1)} MB para esta pasta.`
      )
    }

    await this.client_.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: file.mimeType || "application/octet-stream",
        CacheControl: this.resolveCacheControl(key),
        Metadata: {
          "original-filename": encodeURIComponent(file.filename),
        },
      })
    )

    return {
      key,
      url: this.resolveReturnedUrl(key, bucket),
    }
  }

  async getUploadStream(
    fileData: ProviderUploadStreamDTO
  ): Promise<{
    writeStream: NodeJS.WritableStream
    promise: Promise<ProviderFileResultDTO>
    url: string
    fileKey: string
  }> {
    if (!fileData?.filename) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Nome do ficheiro ausente.")
    }
    assertSafePublicUploadMime(fileData.mimeType, fileData.filename)

    const key = this.resolveObjectKey(fileData.filename, fileData.mimeType)
    const bucket = this.resolveTargetBucket(key)
    const pass = new PassThrough()
    const url = this.resolveReturnedUrl(key, bucket)

    const parts = key.split("/")
    const folder = parts[2] || "products"
    const maxBytes = getMaxUploadBytesForFolder(folder)

    const promise = new Promise<ProviderFileResultDTO>((resolve, reject) => {
      const chunks: Buffer[] = []
      let totalBytes = 0
      let aborted = false

      pass.on("data", (chunk: Buffer | Uint8Array | string) => {
        if (aborted) return
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
        totalBytes += buf.length
        if (totalBytes > maxBytes) {
          aborted = true
          const err = new MedusaError(
            MedusaError.Types.INVALID_DATA,
            `O ficheiro excede o limite permitido de ${(maxBytes / (1024 * 1024)).toFixed(1)} MB para esta pasta.`
          )
          pass.destroy(err)
          reject(err)
          return
        }
        chunks.push(buf)
      })

      pass.on("error", (err) => {
        if (aborted) return
        aborted = true
        reject(err)
      })

      pass.on("end", () => {
        if (aborted) return
        const body = Buffer.concat(chunks)
        this.client_
          .send(
            new PutObjectCommand({
              Bucket: bucket,
              Key: key,
              Body: body,
              ContentType: fileData.mimeType || "application/octet-stream",
              CacheControl: this.resolveCacheControl(key),
              Metadata: {
                "original-filename": encodeURIComponent(fileData.filename),
              },
            })
          )
          .then(() => resolve({ key, url }))
          .catch(reject)
      })
    })

    return {
      writeStream: pass,
      promise,
      url,
      fileKey: key,
    }
  }

  async delete(
    files: ProviderDeleteFileDTO | ProviderDeleteFileDTO[]
  ): Promise<void> {
    const items = (Array.isArray(files) ? files : [files]).filter(
      (file) =>
        Boolean(file?.fileKey) &&
        !file.fileKey.includes("..") &&
        !file.fileKey.includes("\\") &&
        !file.fileKey.includes("\0")
    )
    if (items.length === 0) {
      return
    }
    const buckets = resolveTigrisCandidateBuckets({
      privateBucket: this.config_.privateBucket,
      publicBucket: this.config_.publicBucket,
      bucket: this.config_.bucket,
      preferPublic: true,
    })

    for (const bucket of buckets) {
      try {
        if (items.length > 1) {
          await this.client_.send(
            new DeleteObjectsCommand({
              Bucket: bucket,
              Delete: {
                Objects: items.map((file) => ({ Key: file.fileKey })),
                Quiet: true,
              },
            })
          )
        } else if (items[0]?.fileKey) {
          await this.client_.send(
            new DeleteObjectCommand({
              Bucket: bucket,
              Key: items[0].fileKey,
            })
          )
        }
      } catch (err) {
        this.logger_?.warn(
          `[tigris-file] Falha ao eliminar ficheiro(s) no bucket ${bucket}: ${
            err instanceof Error ? err.message : String(err)
          }`
        )
      }
    }
  }

  async getPresignedDownloadUrl(fileData: ProviderGetFileDTO): Promise<string> {
    const bucket = this.resolveTargetBucket(fileData.fileKey)
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: fileData.fileKey,
    })
    return getSignedUrl(this.client_, command, {
      expiresIn: this.config_.downloadFileDuration,
    })
  }

  async getPresignedUploadUrl(
    fileData: ProviderGetPresignedUploadUrlDTO
  ): Promise<{ url: string; key: string }> {
    if (!fileData?.filename) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Nome do ficheiro ausente.")
    }
    assertSafePublicUploadMime(fileData.mimeType, fileData.filename)

    const key = this.resolveObjectKey(fileData.filename, fileData.mimeType)
    const bucket = this.resolveTargetBucket(key)
    const folder = key.split("/")[2] || "products"
    const maxBytes = getMaxUploadBytesForFolder(folder)
    if (
      typeof fileData.size === "number" &&
      (!Number.isFinite(fileData.size) || fileData.size <= 0 || fileData.size > maxBytes)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `O ficheiro excede o limite permitido de ${(maxBytes / (1024 * 1024)).toFixed(1)} MB para esta pasta.`
      )
    }
    const expiresIn = Math.min(Math.max(fileData.expiresIn ?? 300, 60), 900)
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: fileData.mimeType,
      ContentLength: fileData.size,
    })
    const url = await getSignedUrl(this.client_, command, {
      expiresIn,
    })
    return { url, key }
  }

  async getDownloadStream(file: ProviderGetFileDTO) {
    const bucket = this.resolveTargetBucket(file.fileKey)
    const response = await this.client_.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: file.fileKey,
      })
    )
    return response.Body as NodeJS.ReadableStream
  }

  async getAsBuffer(file: ProviderGetFileDTO): Promise<Buffer> {
    const bucket = this.resolveTargetBucket(file.fileKey)
    const response = await this.client_.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: file.fileKey,
      })
    )
    if (!response.Body) {
      return Buffer.alloc(0)
    }
    return Buffer.from(await response.Body.transformToByteArray())
  }
}

export default TigrisFileProviderService
