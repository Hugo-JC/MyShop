import crypto from "node:crypto"
import fs from "fs/promises"
import path from "path"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { getBackendEnv, getStorageConfig } from "../../../../lib/env"
import {
  MAX_BANNER_UPLOAD_BYTES,
  MAX_PRODUCT_UPLOAD_BYTES,
  validateRasterImageUpload,
} from "../../../../lib/media-validation"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { getAdminActorId, isStoreOwnedBy } from "../../../../lib/store-ownership"
import { validateStoreSlug } from "../../../../lib/tenant-slug"
import type { UploadMediaSchema } from "../middlewares"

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

  const safeFolder = sanitizeSegment(folder || "brand") || "brand"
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

  const safeTenant = store.id

  const safeBaseName =
    sanitizeSegment(filename.replace(/\.[^.]+$/, "")) || "asset"
  const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeBaseName}.${validated.ext}`
  const objectKey = `myshop/${safeTenant}/${safeFolder}/${uniqueName}`

  const env = getBackendEnv()
  const storage = getStorageConfig()

  if (storage.configured) {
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
        mimeType: validated.mimeType,
        content: validated.buffer.toString("binary"),
      })
      const uploaded = Array.isArray(result) ? result[0] : result
      if (uploaded?.url) {
        return res.status(201).json({
          ok: true,
          id: uploaded.id,
          url: uploaded.url,
          key: objectKey,
          provider: storage.provider,
          bytes: validated.buffer.length,
        })
      }
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Servico de armazenamento nao devolveu URL publica."
      )
    } catch (error) {
      if (env.NODE_ENV === "production") {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          `Falha ao guardar imagem no armazenamento externo: ${error instanceof Error ? error.message : "erro desconhecido"}`
        )
      }
    }
  } else if (env.NODE_ENV === "production") {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Armazenamento externo (B2/S3) nao configurado em producao."
    )
  }

  const staticBaseDir = path.resolve(process.cwd(), "static", "uploads")
  const staticDir = path.resolve(staticBaseDir, safeTenant, safeFolder)
  if (!staticDir.startsWith(staticBaseDir + path.sep)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Caminho de upload invalido."
    )
  }

  await fs.mkdir(staticDir, { recursive: true })
  const localFilePath = path.resolve(staticDir, uniqueName)
  if (!localFilePath.startsWith(staticDir + path.sep)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nome de ficheiro de upload invalido."
    )
  }

  await fs.writeFile(localFilePath, validated.buffer)

  const configuredBase = env.MEDUSA_BACKEND_URL?.replace(/\/+$/, "")
  const relativePath = `/static/uploads/${safeTenant}/${safeFolder}/${uniqueName}`
  const url = configuredBase ? `${configuredBase}${relativePath}` : relativePath

  return res.status(201).json({
    ok: true,
    id: uniqueName,
    url,
    key: `uploads/${safeTenant}/${safeFolder}/${uniqueName}`,
    provider: "local",
    bytes: validated.buffer.length,
  })
}
