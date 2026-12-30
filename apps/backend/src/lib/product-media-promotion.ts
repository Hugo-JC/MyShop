import fs from "node:fs/promises"
import path from "node:path"
import { getBackendEnv, getStorageConfig } from "./env"
import {
  extractTigrisKeyFromUrl,
  isKeyOwnedByStore,
  moveObjectInTigris,
  sanitizeEntityId,
  sanitizePathSegment,
  STAGING_ENTITY_SEGMENT,
} from "./tigris-storage"

type RelocateResult = {
  changed: boolean
  images: string[]
  thumbnail: string | null | undefined
  movedCount: number
}

function replaceUrlMap(
  value: string | null | undefined,
  replacements: Map<string, string>
): string | null | undefined {
  if (!value) return value
  const trimmed = value.trim()
  return replacements.get(trimmed) ?? value
}

async function moveLocalStaticFile(
  sourceRelAfterUploads: string,
  targetRelAfterUploads: string
): Promise<boolean> {
  const staticBase = path.resolve(process.cwd(), "static", "uploads")
  const sourcePath = path.resolve(staticBase, sourceRelAfterUploads)
  const targetPath = path.resolve(staticBase, targetRelAfterUploads)
  if (
    !sourcePath.startsWith(staticBase + path.sep) ||
    !targetPath.startsWith(staticBase + path.sep)
  ) {
    return false
  }
  try {
    await fs.access(sourcePath)
    await fs.mkdir(path.dirname(targetPath), { recursive: true })
    await fs.rename(sourcePath, targetPath)
    return true
  } catch {
    return false
  }
}

function extractLocalProductUploadKey(
  rawUrl: string,
  storeId: string
): { storeId: string; entityId: string; filename: string } | null {
  const safeStore = sanitizePathSegment(storeId, 96)
  if (!safeStore) return null
  let pathname = rawUrl.trim()
  if (/^https?:\/\//i.test(pathname)) {
    try {
      pathname = new URL(pathname).pathname
    } catch {
      return null
    }
  } else {
    pathname = pathname.split("?")[0].split("#")[0]
  }
  const prefix = `/static/uploads/${safeStore}/products/`
  const idx = pathname.indexOf(prefix)
  if (idx < 0) return null
  const rest = pathname.slice(idx + prefix.length)
  if (rest.includes("..") || rest.includes("\\")) return null
  const parts = rest.split("/").filter(Boolean)
  if (parts.length !== 2) return null
  return { storeId: safeStore, entityId: parts[0], filename: parts[1] }
}

/**
 * Promotes any `myshop/<storeId>/products/staging/<file>` references (Tigris or
 * local static fallback) into `myshop/<storeId>/products/<productId>/<file>`.
 * Safe and idempotent: external URLs and already-finalized URLs are untouched.
 */
export async function promoteProductStagingMedia(input: {
  storeId: string
  productId: string
  images?: string[] | null
  thumbnail?: string | null
}): Promise<RelocateResult> {
  const safeStoreId = sanitizePathSegment(input.storeId, 96)
  const safeProductId = sanitizeEntityId(input.productId)
  const images = Array.isArray(input.images) ? [...input.images] : []
  const thumbnail = input.thumbnail

  if (!safeStoreId || !safeProductId || safeProductId === STAGING_ENTITY_SEGMENT) {
    return { changed: false, images, thumbnail, movedCount: 0 }
  }

  const allUrls = Array.from(
    new Set(
      [...images, thumbnail ?? ""]
        .map((u) => (typeof u === "string" ? u.trim() : ""))
        .filter(Boolean)
    )
  )
  if (allUrls.length === 0) {
    return { changed: false, images, thumbnail, movedCount: 0 }
  }

  const storage = getStorageConfig()
  const env = getBackendEnv()
  const backendBase = env.MEDUSA_BACKEND_URL?.replace(/\/+$/, "") || "http://localhost:9000"
  const replacements = new Map<string, string>()
  let movedCount = 0

  for (const url of allUrls) {
    try {
      if (storage.configured && storage.provider === "tigris") {
        const key = extractTigrisKeyFromUrl(url)
        if (!key || !isKeyOwnedByStore(key, safeStoreId)) continue
        const parts = key.split("/")
        if (
          parts.length !== 5 ||
          parts[2] !== "products" ||
          parts[3] !== STAGING_ENTITY_SEGMENT
        ) {
          continue
        }
        const targetKey = `myshop/${safeStoreId}/products/${safeProductId}/${parts[4]}`
        const result = await moveObjectInTigris({
          sourceKey: key,
          sourceStoreId: safeStoreId,
          targetKey,
          targetStoreId: safeStoreId,
        })
        if (result?.url) {
          replacements.set(url, result.url)
          if (result.moved) movedCount += 1
        }
        continue
      }

      const localMatch = extractLocalProductUploadKey(url, safeStoreId)
      if (!localMatch || localMatch.entityId !== STAGING_ENTITY_SEGMENT) continue
      const moved = await moveLocalStaticFile(
        `${safeStoreId}/products/${STAGING_ENTITY_SEGMENT}/${localMatch.filename}`,
        `${safeStoreId}/products/${safeProductId}/${localMatch.filename}`
      )
      if (moved) {
        const nextUrl = `${backendBase}/static/uploads/${safeStoreId}/products/${safeProductId}/${localMatch.filename}`
        replacements.set(url, nextUrl)
        movedCount += 1
      }
    } catch (err) {
      console.error(
        "[media-promotion] Failed to promote staging asset:",
        url,
        err instanceof Error ? err.message : err
      )
    }
  }

  if (replacements.size === 0) {
    return { changed: false, images, thumbnail, movedCount: 0 }
  }

  return {
    changed: true,
    images: images.map((img) => replacements.get(img.trim()) ?? img),
    thumbnail: replaceUrlMap(thumbnail, replacements),
    movedCount,
  }
}

/**
 * Copies/moves managed product media when a product is reassigned from one store
 * to another so deleting the old store never breaks the moved product's images.
 */
export async function moveProductMediaBetweenStores(input: {
  fromStoreId?: string | null
  toStoreId: string
  productId: string
  images?: string[] | null
  thumbnail?: string | null
}): Promise<RelocateResult> {
  const safeToStoreId = sanitizePathSegment(input.toStoreId, 96)
  const safeProductId = sanitizeEntityId(input.productId)
  const images = Array.isArray(input.images) ? [...input.images] : []
  const thumbnail = input.thumbnail

  if (!safeToStoreId || !safeProductId) {
    return { changed: false, images, thumbnail, movedCount: 0 }
  }

  const storage = getStorageConfig()
  const env = getBackendEnv()
  const backendBase = env.MEDUSA_BACKEND_URL?.replace(/\/+$/, "") || "http://localhost:9000"
  const replacements = new Map<string, string>()
  let movedCount = 0

  const allUrls = Array.from(
    new Set(
      [...images, thumbnail ?? ""]
        .map((u) => (typeof u === "string" ? u.trim() : ""))
        .filter(Boolean)
    )
  )

  for (const url of allUrls) {
    try {
      if (storage.configured && storage.provider === "tigris") {
        const key = extractTigrisKeyFromUrl(url)
        if (!key) continue
        const parts = key.split("/")
        const sourceStoreId = parts[1]
        if (input.fromStoreId && sourceStoreId !== sanitizePathSegment(input.fromStoreId, 96)) {
          continue
        }
        if (sourceStoreId === safeToStoreId && parts[2] === "products" && parts[3] === safeProductId) {
          continue
        }
        const filename = parts[parts.length - 1]
        const targetKey = `myshop/${safeToStoreId}/products/${safeProductId}/${filename}`
        const result = await moveObjectInTigris({
          sourceKey: key,
          sourceStoreId,
          targetKey,
          targetStoreId: safeToStoreId,
        })
        if (result?.url) {
          replacements.set(url, result.url)
          if (result.moved) movedCount += 1
        }
        continue
      }

      if (input.fromStoreId) {
        const safeFrom = sanitizePathSegment(input.fromStoreId, 96)
        const localMatch = extractLocalProductUploadKey(url, safeFrom)
        if (localMatch && safeFrom !== safeToStoreId) {
          const moved = await moveLocalStaticFile(
            `${safeFrom}/products/${localMatch.entityId}/${localMatch.filename}`,
            `${safeToStoreId}/products/${safeProductId}/${localMatch.filename}`
          )
          if (moved) {
            replacements.set(
              url,
              `${backendBase}/static/uploads/${safeToStoreId}/products/${safeProductId}/${localMatch.filename}`
            )
            movedCount += 1
          }
        }
      }
    } catch (err) {
      console.error(
        "[media-promotion] Failed to move product asset across stores:",
        url,
        err instanceof Error ? err.message : err
      )
    }
  }

  if (replacements.size === 0) {
    return { changed: false, images, thumbnail, movedCount: 0 }
  }

  return {
    changed: true,
    images: images.map((img) => replacements.get(img.trim()) ?? img),
    thumbnail: replaceUrlMap(thumbnail, replacements),
    movedCount,
  }
}
