import crypto from "node:crypto"
import fs from "fs/promises"
import path from "path"
import { Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import type { McpServer } from "@modelcontextprotocol/server"
import { getBackendEnv, getStorageConfig } from "../../env"
import { validateRasterImageUpload } from "../../media-validation"
import { MCP_ERROR_CODES } from "../constants"
import { mcpErr, mcpOk, type McpToolEnv, runGuardedTool } from "./helper"

function sanitizeSegment(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
}

export function registerMediaTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "upload_store_image",
    {
      title: "Enviar Imagem da Loja",
      description:
        "Envia imagem PNG, JPG ou WebP (<= 1.5 MB em products; <= 4 MB em brand/hero/editorial/themes) para a pasta da loja ativa. SVG e videos sao bloqueados.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        filename: z.string().trim().min(1).max(160),
        mime_type: z.enum(["image/png", "image/jpeg", "image/jpg", "image/webp"]),
        content_base64: z.string().min(4).max(6_500_000),
        folder: z
          .enum(["products", "brand", "hero", "editorial", "themes"])
          .default("brand"),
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

          const safeTenant = sanitizeSegment(store!.slug)
          const safeFolder = sanitizeSegment(args.folder)
          const safeBaseName =
            sanitizeSegment(args.filename.replace(/\.[^.]+$/, "")) || "asset"
          const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeBaseName}.${validated.ext}`
          const objectKey = `myshop/${safeTenant}/${safeFolder}/${uniqueName}`
          const storage = getStorageConfig()
          const backendEnv = getBackendEnv()

          if (storage.configured) {
            const fileModule = env.container.resolve(Modules.FILE) as {
              createFiles: (data: {
                filename: string
                mimeType: string
                content: string
              }) => Promise<Array<{ id: string; url: string }> | { id: string; url: string }>
            }
            const result = await fileModule.createFiles({
              filename: objectKey,
              mimeType: validated.mimeType,
              content: validated.buffer.toString("binary"),
            })
            const uploaded = Array.isArray(result) ? result[0] : result
            if (uploaded?.url) {
              return mcpOk({
                uploaded: true,
                id: uploaded.id,
                url: uploaded.url,
                provider: storage.provider,
                bytes: validated.buffer.length,
              })
            }
            return mcpErr(
              MCP_ERROR_CODES.INTERNAL_ERROR,
              "Servico de armazenamento nao devolveu URL publica."
            )
          }

          if (backendEnv.NODE_ENV === "production") {
            return mcpErr(
              MCP_ERROR_CODES.INTERNAL_ERROR,
              "Armazenamento externo (B2/S3) nao configurado em producao."
            )
          }

          const staticBase = path.resolve(process.cwd(), "static", "uploads")
          const targetDir = path.resolve(staticBase, safeTenant, safeFolder)
          if (!targetDir.startsWith(staticBase + path.sep)) {
            return mcpErr(MCP_ERROR_CODES.VALIDATION_ERROR, "Caminho de upload invalido.")
          }
          await fs.mkdir(targetDir, { recursive: true })
          const localPath = path.resolve(targetDir, uniqueName)
          if (!localPath.startsWith(targetDir + path.sep)) {
            return mcpErr(MCP_ERROR_CODES.VALIDATION_ERROR, "Nome de ficheiro invalido.")
          }
          await fs.writeFile(localPath, validated.buffer)
          const base = backendEnv.MEDUSA_BACKEND_URL?.replace(/\/+$/, "") || ""
          return mcpOk({
            uploaded: true,
            id: uniqueName,
            url: `${base}/static/uploads/${safeTenant}/${safeFolder}/${uniqueName}`,
            provider: "local",
            bytes: validated.buffer.length,
          })
        }
      )
  )
}
