import fs from "node:fs/promises"
import path from "node:path"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getStorageConfig } from "../../../../../../../lib/env"
import {
  isPublicMediaFolder,
  NESTED_MEDIA_FOLDERS,
  readObjectFromTigris,
  resolveSafePublicImageMimeType,
} from "../../../../../../../lib/tigris-storage"

const PUBLIC_CACHE_CONTROL = "public, max-age=31536000, immutable"
const SAFE_SEGMENT_PATTERN = /^[a-zA-Z0-9._-]+$/

const LOCAL_EXTENSION_MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
}

function isSafePathSegment(raw: string | undefined): raw is string {
  if (!raw || raw.length > 160) return false
  if (
    raw === "." ||
    raw === ".." ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("\0")
  ) {
    return false
  }
  if (/%2e|%2f|%5c|%00/i.test(raw)) return false
  return SAFE_SEGMENT_PATTERN.test(raw)
}

function applyPublicImageHeaders(
  res: MedusaResponse,
  input: {
    contentType: string
    contentLength?: number
    etag?: string
    lastModified?: string
    contentRange?: string
    acceptRanges?: string
  }
): void {
  res.setHeader("Content-Type", input.contentType)
  res.setHeader("Cache-Control", PUBLIC_CACHE_CONTROL)
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin")
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
  res.removeHeader("X-Powered-By")
  if (typeof input.contentLength === "number" && input.contentLength >= 0) {
    res.setHeader("Content-Length", String(input.contentLength))
  }
  if (input.etag) res.setHeader("ETag", input.etag)
  if (input.lastModified) res.setHeader("Last-Modified", input.lastModified)
  if (input.contentRange) res.setHeader("Content-Range", input.contentRange)
  if (input.acceptRanges) res.setHeader("Accept-Ranges", input.acceptRanges)
}

async function handleNestedMediaRequest(
  req: MedusaRequest,
  res: MedusaResponse,
  headOnly: boolean
): Promise<void> {
  const rawUrl = req.originalUrl || req.url || ""
  if (/%2e|%2f|%5c|%00/i.test(rawUrl)) {
    res.status(400).json({ error: true, message: "Caminho de imagem invalido." })
    return
  }

  const { storeId, folder, entityId, filename } = req.params as {
    storeId?: string
    folder?: string
    entityId?: string
    filename?: string
  }

  if (
    !isSafePathSegment(storeId) ||
    !isSafePathSegment(folder) ||
    !isSafePathSegment(entityId) ||
    !isSafePathSegment(filename)
  ) {
    res.status(400).json({ error: true, message: "Segmento de imagem invalido." })
    return
  }

  const normalizedFolder = folder.toLowerCase()
  if (!isPublicMediaFolder(normalizedFolder) || !NESTED_MEDIA_FOLDERS.has(normalizedFolder)) {
    res.status(403).json({
      error: true,
      message: "Pasta restrita. Utilize um link assinado autenticado para aceder a este ficheiro.",
    })
    return
  }

  const storage = getStorageConfig()
  const key = `myshop/${storeId}/${normalizedFolder}/${entityId}/${filename}`

  let tigrisMiss = false
  if (storage.configured && storage.provider === "tigris") {
    try {
      const result = await readObjectFromTigris({
        key,
        ifNoneMatch: req.headers["if-none-match"] as string | undefined,
        ifModifiedSince: req.headers["if-modified-since"] as string | undefined,
        range: req.headers.range as string | undefined,
        headOnly,
      })

      if (result.status === 404) {
        tigrisMiss = true
      } else if (result.status === 304) {
        res.setHeader("Cache-Control", PUBLIC_CACHE_CONTROL)
        res.setHeader("X-Content-Type-Options", "nosniff")
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin")
        res.setHeader("Access-Control-Allow-Origin", "*")
        res.status(304).end()
        return
      } else {
        const safeMime = resolveSafePublicImageMimeType(result.contentType, filename)
        if (!safeMime) {
          console.warn("[media-proxy] Disallowed content-type:", key, result.contentType)
          res.status(415).json({
            error: true,
            message: "Tipo de ficheiro nao permitido neste endpoint publico.",
          })
          return
        }

        applyPublicImageHeaders(res, {
          contentType: safeMime,
          contentLength: headOnly ? result.contentLength : result.body.byteLength,
          etag: result.etag,
          lastModified: result.lastModified,
          contentRange: result.contentRange,
          acceptRanges: result.acceptRanges,
        })

        res.status(result.status)
        if (headOnly) {
          res.end()
          return
        }
        res.end(Buffer.from(result.body))
        return
      }
    } catch (err) {
      console.error(
        "[media-proxy] Failed to read nested object from Tigris:",
        key,
        err instanceof Error ? err.message : err
      )
      res.status(502).json({
        error: true,
        message: "Falha temporaria ao obter imagem do armazenamento.",
      })
      return
    }
  }

  if (tigrisMiss && process.env.NODE_ENV === "production") {
    res.status(404).json({ error: true, message: "Imagem nao encontrada." })
    return
  }

  const ext = path.extname(filename).toLowerCase()
  const mimeType = LOCAL_EXTENSION_MIME[ext]
  if (!mimeType) {
    res.status(415).json({
      error: true,
      message: "Tipo de imagem nao suportado.",
    })
    return
  }

  const baseDir = path.resolve(process.cwd(), "static", "uploads")
  const entityDir = path.resolve(baseDir, storeId, normalizedFolder, entityId)
  if (!entityDir.startsWith(baseDir + path.sep)) {
    res.status(400).json({ error: true, message: "Caminho invalido." })
    return
  }
  const filePath = path.resolve(entityDir, filename)
  if (!filePath.startsWith(entityDir + path.sep)) {
    res.status(400).json({ error: true, message: "Nome de ficheiro invalido." })
    return
  }

  try {
    const stat = await fs.stat(filePath)
    if (!stat.isFile()) {
      res.status(404).json({ error: true, message: "Imagem nao encontrada." })
      return
    }
    applyPublicImageHeaders(res, {
      contentType: mimeType,
      contentLength: stat.size,
      lastModified: stat.mtime.toUTCString(),
    })
    res.status(200)
    if (headOnly) {
      res.end()
      return
    }
    const content = await fs.readFile(filePath)
    res.end(content)
  } catch {
    res.status(404).json({ error: true, message: "Imagem nao encontrada." })
  }
}

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  await handleNestedMediaRequest(req, res, false)
}

export async function HEAD(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  await handleNestedMediaRequest(req, res, true)
}

export async function OPTIONS(_req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
  res.setHeader("Access-Control-Max-Age", "86400")
  res.status(204).end()
}
