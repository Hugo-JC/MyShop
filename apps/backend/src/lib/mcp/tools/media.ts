import fs from "fs/promises"
import path from "path"
import { z } from "@medusajs/framework/zod"
import type { McpServer } from "@modelcontextprotocol/server"
import { getBackendEnv, getStorageConfig } from "../../env"
import { validateRasterImageUpload } from "../../media-validation"
import {
  buildTigrisObjectKey,
  sanitizeEntityId,
  uploadBufferToTigris,
} from "../../tigris-storage"
import { MCP_ERROR_CODES } from "../constants"
import { mcpErr, mcpOk, type McpToolEnv, runGuardedTool } from "./helper"

export function registerMediaTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "upload_store_image",
    {
      title: "Enviar Imagem da Loja",
      description:
        "Envia imagem PNG, JPG ou WebP (<= 1.5 MB em products; <= 4 MB em brand/hero/editorial/themes) organizada sob myshop/<store_id>/... SVG e videos sao bloqueados.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        filename: z.string().trim().min(1).max(160),
        mime_type: z.enum(["image/png", "image/jpeg", "image/jpg", "image/webp"]),
        content_base64: z.string().min(4).max(6_500_000),
        folder: z
          .enum(["products", "brand", "hero", "editorial", "themes"])
          .default("brand"),
        product_id: z.string().trim().min(1).max(96).optional(),
        entity_id: z.string().trim().min(1).max(96).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "upload_store_image",
          domain: "media",
          requiredScope: "media:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args: { ...args, content_base64: `[base64 len=${args.content_base64.length}]` },
        },
        async ({ store }) => {
          const validated = validateRasterImageUpload({
            mimeType: args.mime_type,
            contentBase64: args.content_base64,
            folder: args.folder,
          })
          if (!validated.ok) {
            return mcpErr(MCP_ERROR_CODES.VALIDATION_ERROR, validated.message)
          }

          const entityId = sanitizeEntityId(args.entity_id || args.product_id)
          const objectKey = buildTigrisObjectKey({
            storeId: store!.id,
            folder: args.folder,
            entityId,
            filename: args.filename,
            ext: validated.ext,
          })
          const storage = getStorageConfig()
          const backendEnv = getBackendEnv()

          if (storage.configured && storage.provider === "tigris") {
            const uploaded = await uploadBufferToTigris({
              key: objectKey,
              buffer: validated.buffer,
              mimeType: validated.mimeType,
              visibility: "public",
            })
            return mcpOk({
              uploaded: true,
              id: uploaded.key,
              key: uploaded.key,
              url: uploaded.url,
              provider: "tigris",
              proxyMode: uploaded.proxyMode,
              bytes: validated.buffer.length,
            })
          }

          if (backendEnv.NODE_ENV === "production") {
            return mcpErr(
              MCP_ERROR_CODES.INTERNAL_ERROR,
              "Armazenamento Tigris nao configurado em producao."
            )
          }

          const relativeAfterMyshop = objectKey.replace(/^myshop\//, "")
          const segments = relativeAfterMyshop.split("/")
          const fileName = segments[segments.length - 1]
          const staticBase = path.resolve(process.cwd(), "static", "uploads")
          const targetDir = path.resolve(staticBase, ...segments.slice(0, -1))
          if (!targetDir.startsWith(staticBase + path.sep)) {
            return mcpErr(MCP_ERROR_CODES.VALIDATION_ERROR, "Caminho de upload invalido.")
          }
          await fs.mkdir(targetDir, { recursive: true })
          const localPath = path.resolve(targetDir, fileName)
          if (!localPath.startsWith(targetDir + path.sep)) {
            return mcpErr(MCP_ERROR_CODES.VALIDATION_ERROR, "Nome de ficheiro invalido.")
          }
          await fs.writeFile(localPath, validated.buffer)
          const base = backendEnv.MEDUSA_BACKEND_URL?.replace(/\/+$/, "") || ""
          return mcpOk({
            uploaded: true,
            id: objectKey,
            key: objectKey,
            url: `${base}/static/uploads/${relativeAfterMyshop}`,
            provider: "local",
            bytes: validated.buffer.length,
          })
        }
      )
  )
}
