import fs from "fs/promises"
import path from "path"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getBackendEnv, getStorageConfig } from "../../../../lib/env"
import {
  MAX_BANNER_UPLOAD_BYTES,
  MAX_PRODUCT_UPLOAD_BYTES,
  validateRasterImageUpload,
} from "../../../../lib/media-validation"
import { getAdminActorId, isStoreOwnedBy } from "../../../../lib/store-ownership"
import { validateStoreSlug } from "../../../../lib/tenant-slug"
import {
  buildTigrisObjectKey,
  deleteObjectFromTigris,
  extractTigrisKeyFromUrl,
  isKeyOwnedByStore,
  isPublicMediaFolder,
  NESTED_MEDIA_FOLDERS,
  sanitizeEntityId,
  sanitizePathSegment,
  uploadBufferToTigris,
} from "../../../../lib/tigris-storage"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import type { DeleteMediaSchema, UploadMediaSchema } from "../middlewares"

export async function GET(
  _req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const storage = getStorageConfig()
  return res.status(200).json({
    provider: storage.provider,
    configured: storage.configured,
    directUploadEnabled: storage.provider === "tigris" && storage.configured,
    bucket: storage.bucket ?? null,
    bucketVisibility: storage.visibility,
    proxyMode: storage.proxyMode,
    publicBucket: storage.publicBucket ?? null,
    privateBucketConfigured: Boolean(storage.privateBucket),
    publicUrl: storage.fileUrl ?? null,
    limits: {
      products_max_bytes: MAX_PRODUCT_UPLOAD_BYTES,
      banners_max_bytes: MAX_BANNER_UPLOAD_BYTES,
    },
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<UploadMediaSchema>,
  res: MedusaResponse
) {
  const {
    filename,
    mime_type: mimeType,
    content_base64: contentBase64,
    store_slug: storeSlug,
    folder,
    product_id: productId,
    entity_id: entityId,
  } = req.validatedBody

  const userId = getAdminActorId(req)
  if (!userId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const slugCheck = validateStoreSlug(storeSlug)
  if (!slugCheck.valid) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, slugCheck.reason)
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { slug: slugCheck.normalized, owner_user_id: userId },
    { select: ["id", "slug", "owner_user_id"], take: 1 }
  )
  if (!isStoreOwnedBy(store, userId)) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${slugCheck.normalized}' nao encontrada.`
    )
  }

  const safeFolder = sanitizePathSegment(folder || "brand", 32) || "brand"
  const validated = validateRasterImageUpload({
    mimeType,
    contentBase64,
    folder: safeFolder,
  })
  if (!validated.ok) {
    if (validated.errorCode === "FILE_TOO_LARGE") {
      return res.status(413).json({
        type: "payload_too_large",
        code: "FILE_TOO_LARGE",
        message: validated.message,
      })
    }
    throw new MedusaError(MedusaError.Types.INVALID_DATA, validated.message)
  }

  const safeEntityId = sanitizeEntityId(entityId || productId)
  const objectKey = buildTigrisObjectKey({
    storeId: store.id,
    folder: safeFolder,
    entityId: safeEntityId,
    filename,
    ext: validated.ext,
  })

  const env = getBackendEnv()
  const storage = getStorageConfig()
  if (storage.configured && storage.provider === "tigris") {
    try {
      const visibility = isPublicMediaFolder(safeFolder) ? "public" : "private"
      const uploaded = await uploadBufferToTigris({
        key: objectKey,
        buffer: validated.buffer,
        mimeType: validated.mimeType,
        visibility,
      })
      return res.status(201).json({
        ok: true,
        id: uploaded.key,
        url: uploaded.url,
        key: uploaded.key,
        provider: "tigris",
        proxyMode: uploaded.proxyMode,
        bytes: validated.buffer.length,
      })
    } catch (error) {
      console.error(
        "[uploads] Tigris PUT failed:",
        error instanceof Error ? error.message : error
      )
      if (env.NODE_ENV === "production") {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          `Falha ao guardar imagem no Tigris Storage: ${error instanceof Error ? error.message : "erro desconhecido"}`
        )
      }
    }
  } else if (env.NODE_ENV === "production") {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Tigris Storage nao configurado em producao."
    )
  }

  const relativeAfterMyshop = objectKey.replace(/^myshop\//, "")
  const relSegments = relativeAfterMyshop.split("/")
  const fileName = relSegments[relSegments.length - 1]
  const staticBaseDir = path.resolve(process.cwd(), "static", "uploads")
  const staticDir = path.resolve(staticBaseDir, ...relSegments.slice(0, -1))
  if (!staticDir.startsWith(staticBaseDir + path.sep)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Caminho de upload invalido."
    )
  }
  await fs.mkdir(staticDir, { recursive: true })
  const localFilePath = path.resolve(staticDir, fileName)
  if (!localFilePath.startsWith(staticDir + path.sep)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nome de ficheiro de upload invalido."
    )
  }
  await fs.writeFile(localFilePath, validated.buffer)
  const configuredBase =
    env.MEDUSA_BACKEND_URL?.replace(/\/+$/, "") || "http://localhost:9000"
  const relativePath = `/static/uploads/${relativeAfterMyshop}`
  const url = `${configuredBase}${relativePath}`

  return res.status(201).json({
    ok: true,
    id: objectKey,
    url,
    key: objectKey,
    provider: "local",
    bytes: validated.buffer.length,
  })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest<DeleteMediaSchema>,
  res: MedusaResponse
) {
  const userId = getAdminActorId(req)
  if (!userId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const { store_slug: storeSlug, url, key: rawKey } = req.validatedBody
  const slugCheck = validateStoreSlug(storeSlug)
  if (!slugCheck.valid) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, slugCheck.reason)
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { slug: slugCheck.normalized, owner_user_id: userId },
    { select: ["id", "slug", "owner_user_id"], take: 1 }
  )
  if (!isStoreOwnedBy(store, userId)) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${slugCheck.normalized}' nao encontrada.`
    )
  }

  const target = rawKey || url
  if (!target) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Indique o URL ou chave do ficheiro a eliminar."
    )
  }

  const tigrisKey = extractTigrisKeyFromUrl(target)
  const storage = getStorageConfig()
  if (tigrisKey && storage.configured && storage.provider === "tigris") {
    if (!isKeyOwnedByStore(tigrisKey, store.id)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Nao tem permissao para eliminar este ficheiro."
      )
    }
    const deleted = await deleteObjectFromTigris({
      key: tigrisKey,
      storeId: store.id,
    })
    return res.status(200).json({
      ok: true,
      deleted: deleted.deleted,
      key: deleted.key,
      provider: "tigris",
    })
  }

  // Handle local development uploads (`static/uploads/<storeId>/<folder>/<file>`)
  const safeTenant = sanitizePathSegment(store.id, 96)
  const rawPath = (() => {
    if (/^https?:\/\//i.test(target)) {
      try {
        return new URL(target).pathname
      } catch {
        return ""
      }
    }
    return target.split("?")[0]
  })()

  const marker = `/static/uploads/${safeTenant}/`
  const markerIdx = rawPath.indexOf(marker)
  if (markerIdx >= 0 && safeTenant) {
    const relAfterStore = rawPath.slice(markerIdx + marker.length)
    const parts = relAfterStore.split("/").filter(Boolean)
    const isValidLocalDepth =
      parts.length === 2 ||
      (parts.length === 3 && NESTED_MEDIA_FOLDERS.has(sanitizePathSegment(parts[0], 32)))
    if (
      isValidLocalDepth &&
      !relAfterStore.includes("..") &&
      !relAfterStore.includes("\\")
    ) {
      const staticBaseDir = path.resolve(process.cwd(), "static", "uploads", safeTenant)
      const filePath = path.resolve(staticBaseDir, ...parts)
      if (filePath.startsWith(staticBaseDir + path.sep)) {
        try {
          await fs.unlink(filePath)
          return res.status(200).json({
            ok: true,
            deleted: true,
            key: `myshop/${safeTenant}/${parts.join("/")}`,
            provider: "local",
          })
        } catch {
          return res.status(200).json({
            ok: true,
            deleted: false,
            provider: "local",
          })
        }
      }
    }
  }

  return res.status(200).json({
    ok: true,
    deleted: false,
    provider: storage.provider,
  })
}
