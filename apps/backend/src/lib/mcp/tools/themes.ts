import { z } from "@medusajs/framework/zod"
import type { McpServer } from "@modelcontextprotocol/server"
import { MYSHOP_MODULE } from "../../../modules/myshop"
import MyshopModuleService from "../../../modules/myshop/service"
import switchStoreThemeWorkflow from "../../../workflows/switch-store-theme"
import updateThemeDraftWorkflow from "../../../workflows/update-theme-draft"
import { getBackendEnv } from "../../env"
import { signPreviewToken } from "../../security"
import { validateMindshopTheme } from "../../theme-guardrails"
import { buildMarketplaceItems } from "../../theme-marketplace-catalog"
import { createPendingMcpAction } from "../approvals"
import { MCP_ERROR_CODES } from "../constants"
import { mcpErr, mcpOk, type McpToolEnv, runGuardedTool } from "./helper"

export function registerThemeTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "list_marketplace_themes",
    {
      title: "Listar Temas do Marketplace",
      description: "Lista temas oficiais publicados e disponiveis para testar em rascunho.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_marketplace_themes",
          domain: "themes",
          requiredScope: "themes:read",
          isWrite: false,
          requiresStore: Boolean(args.store_slug),
          storeSlug: args.store_slug,
          args,
        },
        async () => {
          const myshopService = env.container.resolve<MyshopModuleService>(MYSHOP_MODULE)
          const releases = await myshopService.listThemeReleases(
            { release_status: "published" },
            { take: 50, order: { version: "DESC" } }
          )
          return mcpOk({
            releases: releases.map((r) => ({
              theme_id: r.theme_id,
              version: r.version,
              name: r.name,
              description: r.description,
            })),
            marketplace_catalog: buildMarketplaceItems(releases),
          })
        }
      )
  )

  server.registerTool(
    "get_store_theme",
    {
      title: "Consultar Tema da Loja",
      description: "Devolve o tema publicado e opcionalmente o rascunho atual da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        include_draft: z.boolean().default(true),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "get_store_theme",
          domain: "themes",
          requiredScope: "themes:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const myshopService = env.container.resolve<MyshopModuleService>(MYSHOP_MODULE)
          const installs = await myshopService.listThemeInstallations(
            { store_id: store!.id },
            { take: 1 }
          )
          const install = installs[0]
          if (!install) {
            return mcpOk({ installed: false, store_slug: store!.slug })
          }
          return mcpOk({
            installed: true,
            store_slug: store!.slug,
            theme_id: install.theme_id,
            theme_version: install.theme_version,
            published_revision: install.published_revision,
            settings: install.settings_json,
            sections: install.sections_json,
            validation_report: install.validation_report,
            ...(args.include_draft
              ? {
                  draft_settings: install.draft_settings_json,
                  draft_sections: install.draft_sections_json,
                }
              : {}),
          })
        }
      )
  )

  server.registerTool(
    "validate_theme",
    {
      title: "Validar Guardrails WCAG AA do Tema",
      description: "Verifica anatomia fixa, tipografia permitida e contraste >= 4.5:1.",
      inputSchema: {
        settings: z.record(z.string(), z.unknown()),
        sections: z.array(z.record(z.string(), z.unknown())),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "validate_theme",
          domain: "themes",
          requiredScope: "themes:read",
          isWrite: false,
          requiresStore: false,
          args,
        },
        async () => {
          const result = validateMindshopTheme(args.settings, args.sections)
          return mcpOk({
            valid: result.valid,
            report: result.report,
          })
        }
      )
  )

  server.registerTool(
    "update_theme_draft",
    {
      title: "Atualizar Rascunho do Tema",
      description:
        "Guarda alteracoes apenas no rascunho da loja ativa (nunca publica automaticamente ao vivo).",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        settings: z.record(z.string(), z.unknown()),
        sections: z.array(z.record(z.string(), z.unknown())),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "update_theme_draft",
          domain: "themes",
          requiredScope: "themes:draft",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const validation = validateMindshopTheme(args.settings, args.sections)
          if (!validation.valid) {
            return mcpErr(
              MCP_ERROR_CODES.THEME_VALIDATION_FAILED,
              "O rascunho viola os guardrails WCAG AA ou anatomia obrigatoria.",
              { report: validation.report }
            )
          }
          const { result } = await updateThemeDraftWorkflow(env.container).run({
            input: {
              store_id: store!.id,
              settings: args.settings,
              sections: args.sections,
            },
          })
          return mcpOk({
            draft_updated: true,
            store_slug: store!.slug,
            published_revision: result.installation.published_revision,
            report: validation.report,
          })
        }
      )
  )

  server.registerTool(
    "switch_theme_draft",
    {
      title: "Trocar Tema em Rascunho",
      description:
        "Aplica um tema do marketplace sempre em modo rascunho (publish_immediately: false forcado).",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        theme_id: z.string().trim().min(1),
        theme_version: z.string().trim().optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "switch_theme_draft",
          domain: "themes",
          requiredScope: "themes:draft",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const myshopService = env.container.resolve<MyshopModuleService>(MYSHOP_MODULE)
          const releases = await myshopService.listThemeReleases(
            { theme_id: args.theme_id, release_status: "published" },
            { order: { version: "DESC" }, take: 25 }
          )
          if (releases.length === 0) {
            return mcpErr(
              MCP_ERROR_CODES.NOT_FOUND,
              `Tema '${args.theme_id}' nao encontrado ou nao publicado.`
            )
          }
          const chosenVersion = args.theme_version
            ? releases.find((r) => r.version === args.theme_version)?.version
            : releases[0].version
          if (!chosenVersion) {
            return mcpErr(
              MCP_ERROR_CODES.NOT_FOUND,
              `Versao '${args.theme_version}' nao publicada para '${args.theme_id}'.`
            )
          }
          const { result } = await switchStoreThemeWorkflow(env.container).run({
            input: {
              store_id: store!.id,
              theme_id: args.theme_id,
              theme_version: chosenVersion,
              publish_immediately: false,
              published_by: `mcp-draft:${env.principal.ownerUserId}`,
            },
          })
          return mcpOk({
            draft_switched: true,
            publish_immediately: false,
            store_slug: store!.slug,
            theme_id: args.theme_id,
            theme_version: chosenVersion,
            installation_id: result.installation.id,
          })
        }
      )
  )

  server.registerTool(
    "create_theme_preview_link",
    {
      title: "Gerar Link de Pre-visualizacao",
      description: "Gera um link assinado temporario (15 min) para ver o rascunho da loja.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "create_theme_preview_link",
          domain: "themes",
          requiredScope: "themes:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const token = signPreviewToken(store!.id, store!.slug, 900)
          const storefrontUrl = getBackendEnv().STOREFRONT_URL.replace(/\/+$/, "")
          return mcpOk({
            preview_url: `${storefrontUrl}/?preview_token=${encodeURIComponent(token)}&tenant=${encodeURIComponent(store!.slug)}`,
            expires_in_seconds: 900,
          })
        }
      )
  )

  server.registerTool(
    "list_theme_publications",
    {
      title: "Historico de Publicacoes de Tema",
      description: "Lista publicacoes anteriores do tema da loja ativa para auditoria ou reversao.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        limit: z.number().int().min(1).max(30).default(15),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_theme_publications",
          domain: "themes",
          requiredScope: "themes:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const myshopService = env.container.resolve<MyshopModuleService>(MYSHOP_MODULE)
          const [pubs, count] =
            await myshopService.listAndCountThemePublications(
              { store_id: store!.id },
              {
                take: args.limit,
                order: { publication_number: "DESC" },
                select: [
                  "id",
                  "publication_number",
                  "theme_id",
                  "theme_version",
                  "published_by",
                  "published_at",
                ],
              }
            )
          return mcpOk({ count, publications: pubs })
        }
      )
  )

  server.registerTool(
    "publish_theme",
    {
      title: "Propor Publicacao do Tema ao Vivo",
      description:
        "Acao Amarela: valida o rascunho WCAG AA e cria pedido de confirmacao humana para publicar na loja ao vivo.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        expected_revision: z.number().int().min(0).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "publish_theme",
          domain: "themes",
          requiredScope: "themes:publish",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "theme_publish",
          args,
        },
        async ({ correlationId, store }) => {
          const myshopService = env.container.resolve<MyshopModuleService>(MYSHOP_MODULE)
          const installs = await myshopService.listThemeInstallations(
            { store_id: store!.id },
            { take: 1 }
          )
          const current = installs[0]
          if (!current) {
            return mcpErr(
              MCP_ERROR_CODES.NOT_FOUND,
              "A loja nao possui tema instalado."
            )
          }
          const validation = validateMindshopTheme(
            current.draft_settings_json,
            current.draft_sections_json
          )
          if (!validation.valid) {
            return mcpErr(
              MCP_ERROR_CODES.THEME_VALIDATION_FAILED,
              "Publicacao bloqueada: o rascunho nao passou na validacao WCAG AA.",
              { report: validation.report }
            )
          }
          const expectedRevision =
            typeof args.expected_revision === "number"
              ? args.expected_revision
              : current.published_revision
          const pending = await createPendingMcpAction(env.container, {
            principal: env.principal,
            storeId: store!.id,
            storeSlug: store!.slug,
            toolName: "publish_theme",
            riskCategory: "theme_publish",
            impactSummary: `Publicar rascunho do tema '${current.theme_id}' (${current.theme_version}) na loja '${store!.name}' (revisao ${current.published_revision} -> ${current.published_revision + 1}).`,
            payload: { expected_revision: expectedRevision },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )

  server.registerTool(
    "rollback_theme",
    {
      title: "Propor Reversao de Tema",
      description:
        "Acao Amarela: cria pedido de aprovacao humana para restaurar uma publicacao anterior da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        publication_id: z.string().trim().min(1),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "rollback_theme",
          domain: "themes",
          requiredScope: "themes:publish",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "theme_publish",
          args,
        },
        async ({ correlationId, store }) => {
          const myshopService = env.container.resolve<MyshopModuleService>(MYSHOP_MODULE)
          const pub = await myshopService
            .retrieveThemePublication(args.publication_id)
            .catch(() => null)
          if (!pub || pub.store_id !== store!.id) {
            return mcpErr(
              MCP_ERROR_CODES.CROSS_TENANT_FORBIDDEN,
              "Publicacao nao encontrada ou pertence a outra loja."
            )
          }
          const pending = await createPendingMcpAction(env.container, {
            principal: env.principal,
            storeId: store!.id,
            storeSlug: store!.slug,
            toolName: "rollback_theme",
            riskCategory: "theme_publish",
            impactSummary: `Reverter loja '${store!.name}' para a publicacao #${pub.publication_number} (${pub.theme_id} v${pub.theme_version}).`,
            payload: { publication_id: pub.id },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )
}
