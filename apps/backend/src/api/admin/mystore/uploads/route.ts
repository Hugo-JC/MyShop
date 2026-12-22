import fs from "fs/promises"
import path from "path"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { getBackendEnv, getStorageConfig } from "../../../../lib/env"
import { validateRasterImageUpload } from "../../../../lib/media-validation"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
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
  const {
    filename,
    mime_type: mimeType,
    content_base64: contentBase64,
    store_slug: storeSlug,
    folder,
  } = req.validatedBody

  const validated = validateRasterImageUpload({
    mimeType,
    contentBase64,
  })
  if (!validated.ok) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, validated.message)
  }

  let safeTenant = "shared"
  if (storeSlug && storeSlug.trim()) {
    const normalizedSlug = sanitizeSegment(storeSlug.trim())
    const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
    const stores = await myshopService.listMyshopStores(
      { slug: normalizedSlug },
      { take: 1 }
    )
    if (stores.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Loja '${normalizedSlug}' nao encontrada.`
      )
    }
    safeTenant = normalizedSlug
  }

  const safeFolder = sanitizeSegment(folder || "brand") || "brand"
  const safeBaseName =
    sanitizeSegment(filename.replace(/\.[^.]+$/, "")) || "asset"
  const objectKey = `myshop/${safeTenant}/${safeFolder}/${Date.now()}-${safeBaseName}.${validated.ext}`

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
  const localFileName = `${Date.now()}-${safeBaseName}.${validated.ext}`
  const localFilePath = path.resolve(staticDir, localFileName)
  if (!localFilePath.startsWith(staticDir + path.sep)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nome de ficheiro de upload invalido."
    )
  }

  await fs.writeFile(localFilePath, validated.buffer)

  const configuredBase = env.MEDUSA_BACKEND_URL?.replace(/\/+$/, "")
  const relativePath = `/static/uploads/${safeTenant}/${safeFolder}/${localFileName}`
  const url = configuredBase ? `${configuredBase}${relativePath}` : relativePath

  return res.status(201).json({
    ok: true,
    id: localFileName,
    url,
    key: `uploads/${safeTenant}/${safeFolder}/${localFileName}`,
    provider: "local",
    bytes: validated.buffer.length,
  })
}
