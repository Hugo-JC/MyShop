import type { MedusaContainer } from "@medusajs/framework/types"
import type { McpServer } from "@modelcontextprotocol/server"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"
import { ALLOWED_FONT_PAIRS, ALLOWED_SECTION_TYPES } from "../theme-guardrails"
import type { AuthenticatedMcpPrincipal } from "./auth"
import { MCP_DOMAIN_LABELS_PT, MCP_SCOPE_LABELS_PT } from "./constants"
import {
  listAuthorizedStoresForPrincipal,
  resolveMcpStoreContext,
} from "./store-context"

export function registerMcpResources(
  server: McpServer,
  container: MedusaContainer,
  principal: AuthenticatedMcpPrincipal
) {
  server.registerResource(
    "merchant-context",
    "myshop://context/me",
    {
      title: "Contexto do Lojista e Lojas Autorizadas",
      description:
        "Perfil autenticado, loja ativa atual, lojas autorizadas e escopos concedidos.",
      mimeType: "application/json",
    },
    async () => {
      const stores = await listAuthorizedStoresForPrincipal(container, principal)
      const active = stores.find((s) => s.id === principal.activeStoreId) || null
      return {
        contents: [
          {
            uri: "myshop://context/me",
            mimeType: "application/json",
            text: JSON.stringify(
              {
                owner_user_id: principal.ownerUserId,
                client_id: principal.clientId,
                grant_type: principal.grantType,
                scopes: principal.scopes,
                active_store: active
                  ? { id: active.id, slug: active.slug, name: active.name }
                  : null,
                authorized_stores: stores.map((s) => ({
                  slug: s.slug,
                  name: s.name,
                  status: s.status,
                  access_mode: s.access_mode,
                  currency_code: s.currency_code,
                  allowed_domains: s.allowed_domains,
                })),
              },
              null,
              2
            ),
          },
        ],
      }
    }
  )

  server.registerResource(
    "agent-limits",
    "myshop://policies/agent-limits",
    {
      title: "Limites e Politica de Seguranca do Agente",
      description: "Regras de autonomia em 3 camadas (Verde, Amarelo e Vermelho).",
      mimeType: "application/json",
    },
    async () => ({
      contents: [
        {
          uri: "myshop://policies/agent-limits",
          mimeType: "application/json",
          text: JSON.stringify(
            {
              autonomy_layers: {
                green_automatic: [
                  "Leituras de lojas, catalogo, stock, encomendas e temas",
                  "Criar/editar produtos, colecoes, categorias e rascunhos de tema",
                  "Upload de imagens PNG, JPG ou WebP (<= 4 MB)",
                  "Notificacoes de encomenda (max 10/hora por loja)",
                ],
                yellow_human_approval_required: [
                  "Exclusao de produtos, variantes, colecoes, categorias ou promocoes",
                  "Publicacao ou reversao de tema ao vivo",
                  "Descontos acima do teto da loja ou lotes grandes",
                  "Quedas de preco superiores a 50%",
                  "Alteracao de dominio, suspensao/ativacao de loja e provisionamento",
                  "Cancelamento de encomenda e operacoes financeiras",
                ],
                red_permanently_blocked: [
                  "Apagar loja (delete_store)",
                  "Aprovar ou rejeitar pedidos de confirmacao humana",
                  "Alterar politicas MCP ou revogar outros clientes",
                  "Upload de SVG",
                  "Execucao de SQL/codigo ou leitura de segredos",
                ],
              },
              domain_labels: MCP_DOMAIN_LABELS_PT,
              scope_labels: MCP_SCOPE_LABELS_PT,
            },
            null,
            2
          ),
        },
      ],
    })
  )

  server.registerResource(
    "active-store-summary",
    "myshop://stores/active/summary",
    {
      title: "Resumo da Loja Ativa",
      description: "Metadados, moeda, pais e limites da loja ativa no MCP.",
      mimeType: "application/json",
    },
    async () => {
      const ctx = await resolveMcpStoreContext(container, principal)
      return {
        contents: [
          {
            uri: "myshop://stores/active/summary",
            mimeType: "application/json",
            text: JSON.stringify(ctx.ok ? ctx.store : { error: ctx.message }, null, 2),
          },
        ],
      }
    }
  )

  server.registerResource(
    "theme-guardrails",
    "myshop://stores/active/theme/guardrails",
    {
      title: "Regras de Tema e WCAG AA",
      description: "Anatomia fixa, pares tipograficos permitidos e limites de contraste.",
      mimeType: "application/json",
    },
    async () => ({
      contents: [
        {
          uri: "myshop://stores/active/theme/guardrails",
          mimeType: "application/json",
          text: JSON.stringify(
            {
              allowed_font_pairs: ALLOWED_FONT_PAIRS,
              allowed_section_types: ALLOWED_SECTION_TYPES,
              wcag_aa_min_contrast: 4.5,
              required_order: ["hero_banner", "featured_collections"],
              signature_locked: "footer.show_mindshop_signature === true",
            },
            null,
            2
          ),
        },
      ],
    })
  )

  server.registerResource(
    "active-theme-draft",
    "myshop://stores/active/theme/draft",
    {
      title: "Rascunho do Tema da Loja Ativa",
      description: "Configuracao atual em rascunho e ultimo relatorio de validacao.",
      mimeType: "application/json",
    },
    async () => {
      const ctx = await resolveMcpStoreContext(container, principal)
      if (!ctx.ok) {
        return {
          contents: [
            {
              uri: "myshop://stores/active/theme/draft",
              mimeType: "application/json",
              text: JSON.stringify({ error: ctx.message }, null, 2),
            },
          ],
        }
      }
      const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
      const installs = await myshopService.listThemeInstallations(
        { store_id: ctx.store.id },
        { take: 1 }
      )
      return {
        contents: [
          {
            uri: "myshop://stores/active/theme/draft",
            mimeType: "application/json",
            text: JSON.stringify(installs[0] ?? { installed: false }, null, 2),
          },
        ],
      }
    }
  )
}
