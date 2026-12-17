import fs from "fs/promises"
import path from "path"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { getStorageConfig } from "../../../../lib/env"
import type { UploadMediaSchema } from "../middlewares"

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
}

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

function sanitizeSegment(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
}

export async function GET(
  _req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const storage = getStorageConfig()
  return res.status(200).json({
    provider: storage.provider,
    configured: storage.configured,
    bucket: storage.bucket ?? null,
    region: storage.region,
    endpoint: storage.endpoint ?? null,
    file_url: storage.fileUrl ?? null,
    force_path_style: storage.forcePathStyle,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<UploadMediaSchema>,
  res: MedusaResponse
) {
  const { filename, mime_type: mimeType, content_base64: contentBase64, store_slug: storeSlug, folder } =
    req.validatedBody

  const normalizedMime = mimeType.toLowerCase()
  const ext = ALLOWED_MIME_EXTENSIONS[normalizedMime]
  if (!ext) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Tipo de ficheiro não suportado. Utilize PNG, JPG, WebP ou SVG."
    )
  }

  const base64Clean = contentBase64.replace(/^data:[^;]+;base64,/, "").trim()
  const buffer = Buffer.from(base64Clean, "base64")
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "O ficheiro excede o limite de 4 MB ou está vazio."
    )
  }

  const safeTenant = sanitizeSegment(storeSlug || "shared") || "shared"
  const safeFolder = sanitizeSegment(folder || "brand") || "brand"
  const safeBaseName =
    sanitizeSegment(filename.replace(/\.[^.]+$/, "")) || "asset"
  const objectKey = `myshop/${safeTenant}/${safeFolder}/${Date.now()}-${safeBaseName}.${ext}`

  const storage = getStorageConfig()

  // Prefer Medusa File Service (backed by Backblaze B2 when configured)
  try {
    const fileModule = req.scope.resolve(Modules.FILE) as {
      createFiles: (
        data:
          | { filename: string; mimeType: string; content: string }
          | Array<{ filename: string; mimeType: string; content: string }>
      ) => Promise<Array<{ id: string; url: string }> | { id: string; url: string }>
    }

    const result = await fileModule.createFiles({
      filename: objectKey,
      mimeType: normalizedMime,
      content: buffer.toString("binary"),
    })
    const uploaded = Array.isArray(result) ? result[0] : result
    if (uploaded?.url) {
      return res.status(201).json({
        ok: true,
        id: uploaded.id,
        url: uploaded.url,
        key: objectKey,
        provider: storage.provider,
        bytes: buffer.length,
      })
    }
  } catch {
    // Fall back to static/local upload directory when file module is unavailable
  }

  const staticDir = path.resolve(
    process.cwd(),
    "static",
    "uploads",
    safeTenant,
    safeFolder
  )
  await fs.mkdir(staticDir, { recursive: true })
  const localFileName = `${Date.now()}-${safeBaseName}.${ext}`
  const localFilePath = path.join(staticDir, localFileName)
  await fs.writeFile(localFilePath, buffer)

  const baseUrl = `${req.protocol}://${req.get("host")}`
  const url = `${baseUrl}/static/uploads/${safeTenant}/${safeFolder}/${localFileName}`

  return res.status(201).json({
    ok: true,
    id: localFileName,
    url,
    key: `uploads/${safeTenant}/${safeFolder}/${localFileName}`,
    provider: "local",
    bytes: buffer.length,
  })
}
