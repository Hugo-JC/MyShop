import fs from "node:fs/promises"
import path from "node:path"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getStorageConfig } from "../../../lib/env"
import {
  readObjectFromTigris,
  resolveSafePublicImageMimeType,
} from "../../../lib/tigris-storage"

const PUBLIC_CACHE_CONTROL = "public, max-age=86400, must-revalidate"
const SAFE_SEGMENT_PATTERN = /^[a-zA-Z0-9._-]+$/

function isSafeFilename(raw: string | undefined): raw is string {
  if (!raw || raw.length > 200) return false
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

function applyHeaders(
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

/**
 * Fallback proxy for images uploaded via Medusa's built-in `/admin/uploads`
 * (`file-s3` / `file-local`), which stores objects at the bucket/static root
 * rather than under `myshop/<storeId>/<folder>/<filename>`.
 */
async function handleLegacyMedia(
  req: MedusaRequest,
  res: MedusaResponse,
  headOnly: boolean
): Promise<void> {
  const rawUrl = req.originalUrl || req.url || ""
  if (/%2e|%2f|%5c|%00/i.test(rawUrl)) {
    res.status(400).json({ error: true, message: "Caminho de imagem invalido." })
    return
  }

  const { filename } = req.params as { filename?: string }
  if (!isSafeFilename(filename)) {
    res.status(400).json({ error: true, message: "Nome de ficheiro invalido." })
    return
  }

  const expectedMime = resolveSafePublicImageMimeType(null, filename)
  if (!expectedMime) {
    res.status(415).json({ error: true, message: "Tipo de imagem nao suportado." })
    return
  }

  const storage = getStorageConfig()
  let tigrisMiss = false
  if (storage.configured && storage.provider === "tigris") {
    try {
      const result = await readObjectFromTigris({
        key: filename,
        allowRootKey: true,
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
        res.status(304).end()
        return
      } else {
        const safeMime = resolveSafePublicImageMimeType(result.contentType, filename)
        if (!safeMime) {
          res.status(415).json({ error: true, message: "Tipo de ficheiro nao permitido." })
          return
        }
        applyHeaders(res, {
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
        "[media-legacy-proxy] Failed to read object from Tigris:",
        filename,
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

  const staticBase = path.resolve(process.cwd(), "static")
  const filePath = path.resolve(staticBase, filename)
  if (!filePath.startsWith(staticBase + path.sep)) {
    res.status(400).json({ error: true, message: "Caminho invalido." })
    return
  }

  try {
    const stat = await fs.stat(filePath)
    if (!stat.isFile()) {
      res.status(404).json({ error: true, message: "Imagem nao encontrada." })
      return
    }
    applyHeaders(res, {
      contentType: expectedMime,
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
  await handleLegacyMedia(req, res, false)
}

export async function HEAD(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  await handleLegacyMedia(req, res, true)
}

export async function OPTIONS(_req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
  res.setHeader("Access-Control-Max-Age", "86400")
  res.status(204).end()
}
