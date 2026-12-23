# Catálogo de Contratos MCP — Tools, Resources e Prompts

**Data:** 2026-12-21  
**Compatibilidade de Schema:** Zod `4.6.7` / Standard Schema (via `@modelcontextprotocol/server` v2).  
**Idioma das descrições ao modelo:** Português claro (orientado a lojistas angolanos, moeda padrão `aoa` / Kz quando configurada na loja).

---

## 1. Convenções Globais

- **Parâmetro opcional `store_slug`:** quase todas as ferramentas de domínio aceitam `store_slug?: string`. Se omitido, o servidor usa a `active_store_id` persistida no `mcp_client_grant`. Em qualquer caso, o `Store Access Guard` valida a autorização **em tempo real** na tabela `mcp_store_authorization`.
- **Parâmetro opcional `idempotency_key`:** recomendado em ferramentas de criação para impedir duplicação em retries de rede (TTL 5 min).
- **Resposta de sucesso:** conteúdo estruturado JSON (`structuredContent` quando suportado + resumo textual curto em `content[0].text` para legibilidade em ChatGPT/Claude).
- **Resposta de confirmação humana (2 passos):**
  ```json
  {
    "status": "pending_human_approval",
    "action_id": "mcp_act_01J...",
    "store_slug": "capshop",
    "risk_category": "theme_publish",
    "impact_summary": "Publicar rascunho do tema 'Sky Blue' na loja 'CapShop' (revisão 4 -> 5).",
    "expires_at": "2026-12-21T10:15:00.000Z",
    "next_step": "Peça ao lojista para abrir o painel Admin em Definições -> Autorizações MCP -> Aprovações Pendentes e clicar em Aprovar."
  }
  ```
- **Códigos de erro padronizados (`isError: true`):**
  - `AUTH_REQUIRED` / `INVALID_TOKEN` / `GRANT_REVOKED`
  - `STORE_CONTEXT_REQUIRED` (retorna também a lista de `available_stores`)
  - `STORE_MCP_DISABLED` (loja foi desligada/removida na aba **Autorizações MCP**)
  - `STORE_READ_ONLY` (loja está em modo `read_only`)
  - `CROSS_TENANT_FORBIDDEN` (recurso não pertence à loja ativa)
  - `SCOPE_DENIED` (token/grant não possui o escopo necessário)
  - `DOMAIN_DISABLED` (domínio desligado nas políticas da loja)
  - `APPROVAL_REQUIRED` (não deve ocorrer fora do fluxo automático; salvaguarda extra)
  - `POLICY_BLOCKED` (ação permanentemente bloqueada ou viola guardrail)
  - `THEME_VALIDATION_FAILED` (detalha falhas WCAG AA / anatomia)
  - `NOT_SUPPORTED_BY_PROVIDER` (ex.: capture/refund AppyPay ainda não implementado)
  - `RATE_LIMITED` (`retry_after_seconds`)
  - `CONFLICT_REVISION` (revisão de tema mudou em paralelo no Admin)
  - `NOT_FOUND` / `VALIDATION_ERROR` / `INTERNAL_ERROR`

---

## 2. Tools — Catálogo Completo

### 2.1 Contexto, Identidade e Lojas (`domain: stores`)

| Tool | Política | Escopo | Input Principal | Execução Interna |
| --- | --- | --- | --- | --- |
| `get_merchant_context` | Verde | `mcp:read` | `{}` | Lê utilizador Admin autenticado, `client_id`, `active_store`, `allowed_stores` (filtradas por `mcp_store_authorization.enabled=true`), escopos e restrições ativas. |
| `list_authorized_stores` | Verde | `stores:read` | `{}` | Lista apenas lojas ativas/autorizadas com `id`, `name`, `slug`, `status`, `access_mode`, `default_country_code`, `default_currency`, `allowed_domains`. |
| `switch_active_store` | Verde | `stores:read` | `{ store_slug }` | Valida acesso em tempo real, atualiza `mcp_client_grant.active_store_id` e devolve resumo da nova loja ativa. |
| `get_store_overview` | Verde | `stores:read` | `{ store_slug? }` | Resumo operacional da loja (produtos publicados, pedidos recentes, estado do tema, moeda/região, pendências MCP). *(Corrigir agregação AOA no P1 antes de reportar receita total!)* |
| `update_store_profile` | Verde | `stores:write` | `{ store_slug?, name?, default_country_code? }` | `updateMyshopStoreWorkflow` *(alterar `primary_domain` ou `slug` vai para **Amarelo**).* |
| `update_store_domain` | **Amarelo** | `stores:write` | `{ store_slug?, primary_domain }` | Cria `mcp_pending_action`; na aprovação executa `updateMyshopStoreWorkflow` após validação estrita de hostname. |
| `set_store_status` | **Amarelo** | `stores:write` | `{ store_slug?, status: "active" \| "suspended", reason }` | Cria `mcp_pending_action`; na aprovação executa `updateStoreStatusWorkflow`. |
| `provision_store` | **Amarelo** | `stores:write` | `{ name, slug, primary_domain, theme_id?, default_country_code? }` | Cria `mcp_pending_action`; na aprovação executa `provisionMyshopStoreWorkflow` (e **não** auto-ativa `mcp_store_authorization` sem decisão humana). |
| `get_pending_action_status` | Verde | `mcp:read` | `{ action_id }` | Devolve estado atual (`pending`, `executed`, `rejected`, `expired`, `failed`), resumo e resultado se executada. |
| `list_pending_actions` | Verde | `mcp:read` | `{ store_slug?, status?, limit? }` | Lista pedidos pendentes da loja/grant para o agente informar o lojista. |

> **Bloqueado (sem tool):** `delete_store` (`deleteMyshopStoreWorkflow`), alteração de `mcp_store_authorization`, aprovação/rejeição de `mcp_pending_action`, gestão de tokens/utilizadores.

### 2.2 Catálogo e Coleções (`domain: catalog`)

Todas as leituras e escritas forçam `sales_channel_id` da loja ativa (`store_slug` ou `active_store_id`).

| Tool | Política | Escopo | Input Principal | Execução Interna |
| --- | --- | --- | --- | --- |
| `list_products` | Verde | `catalog:read` | `{ store_slug?, q?, category_id?, collection_id?, status?, limit?, offset? }` | `query.graph` com filtro obrigatório em `sales_channels.id`. Escapa wildcards LIKE `%`/`_`. |
| `get_product` | Verde | `catalog:read` | `{ store_slug?, product_id?, handle? }` | `query.graph` validando pertença ao `sales_channel_id` da loja (retorna `CROSS_TENANT_FORBIDDEN` se existir noutro tenant). |
| `create_product` | Verde | `catalog:write` | `{ store_slug?, title, description?, handle?, status?, options?, variants?, prices?, images?, category_ids?, collection_id?, tags?, idempotency_key? }` | `createProductsWorkflow` vinculando automaticamente apenas ao `sales_channel_id` da loja ativa e validando URLs de imagem seguras. |
| `update_product` | Verde | `catalog:write` | `{ store_slug?, product_id, title?, description?, handle?, status?, images?, category_ids?, collection_id?, tags?, metadata? }` | Verifica posse pelo tenant -> `updateProductsWorkflow`. Bloqueia chaves reservadas em `metadata` (`myshop_*`). |
| `bulk_update_products` | Verde até `max_bulk_items` (25) / **Amarelo** acima | `catalog:write` | `{ store_slug?, updates: [...] }` | Valida posse de todos os IDs e variação de preço (`>50%` queda força **Amarelo**). |
| `delete_product` | **Amarelo** | `catalog:write` | `{ store_slug?, product_id, reason? }` | Valida posse -> cria `mcp_pending_action(delete)` -> na aprovação executa `deleteProductsWorkflow`. |
| `manage_product_variants` | Verde (criar/editar) / **Amarelo** (apagar) | `catalog:write` | `{ store_slug?, product_id, operation, variant }` | `createProductVariantsWorkflow` / `updateProductVariantsWorkflow` / `deleteProductVariantsWorkflow` (apagar pede aprovação). |
| `list_collections` | Verde | `catalog:read` | `{ store_slug?, q?, limit?, offset? }` | `query.graph` (`product_collection`). |
| `create_collection` / `update_collection` | Verde | `catalog:write` | `{ store_slug?, title, handle?, metadata? }` | `createCollectionsWorkflow` / `updateCollectionsWorkflow`. |
| `delete_collection` | **Amarelo** | `catalog:write` | `{ store_slug?, collection_id }` | `mcp_pending_action` -> `deleteCollectionsWorkflow`. |
| `list_categories` / `create_category` / `update_category` | Verde | `catalog:read` / `catalog:write` | `{ store_slug?, ... }` | `query.graph` / `createProductCategoriesWorkflow` / `updateProductCategoriesWorkflow`. |
| `delete_category` | **Amarelo** | `catalog:write` | `{ store_slug?, category_id }` | `mcp_pending_action` -> `deleteProductCategoriesWorkflow`. |

### 2.3 Inventário e Preços (`domain: inventory`)

| Tool | Política | Escopo | Input Principal | Execução Interna |
| --- | --- | --- | --- | --- |
| `get_inventory_levels` | Verde | `catalog:read` | `{ store_slug?, sku?, product_id?, limit? }` | `query.graph` filtrado por `sales_channel_id` / stock locations ligadas. |
| `adjust_inventory` | Verde (até `max_bulk_items`) | `inventory:write` | `{ store_slug?, variant_id \| sku, location_id?, stocked_quantity \| delta }` | Verifica posse -> `updateInventoryLevelsWorkflow` (impede stock negativo salvo opção explícita). |
| `update_variant_prices` | Verde (queda <= 50%) / **Amarelo** (queda > 50% ou lote > `max_bulk_items`) | `catalog:write` | `{ store_slug?, variant_id, prices: [{ currency_code, amount }] }` | Verifica posse e moeda da loja -> `upsertVariantPricesWorkflow`. |

### 2.4 Encomendas, Fulfillment e Clientes (`domain: orders` / `customers`)

| Tool | Política | Escopo | Input Principal | Execução Interna |
| --- | --- | --- | --- | --- |
| `list_orders` | Verde | `orders:read` | `{ store_slug?, status?, payment_status?, q?, limit?, offset? }` | `query.graph` filtrado na BD por `sales_channel_id` (nunca pós-filtro em memória). |
| `get_order` | Verde | `orders:read` | `{ store_slug?, order_id }` | Verifica pertença ao tenant; omite segredos de gateway/tokens. |
| `add_order_note` | Verde | `orders:write` | `{ store_slug?, order_id, note }` | Verifica posse -> atualiza `metadata.internal_notes` sem sobrescrever `myshop_*`. |
| `create_order_fulfillment` | Verde | `orders:write` | `{ store_slug?, order_id, items?, no_notification? }` | Verifica posse -> `createOrderFulfillmentWorkflow`. |
| `create_order_shipment` | Verde | `orders:write` | `{ store_slug?, order_id, fulfillment_id, labels? }` | Verifica posse -> `createOrderShipmentWorkflow`. |
| `cancel_order` | **Amarelo** (se pago/autorizado) / Verde (se rascunho não pago) | `orders:write` | `{ store_slug?, order_id, reason }` | `mcp_pending_action(finance)` -> `cancelOrderWorkflow`. |
| `capture_order_payment` | **Amarelo** | `finance:approve` | `{ store_slug?, order_id, payment_id, amount? }` | Verifica suporte do provider; em AppyPay live devolve `NOT_SUPPORTED_BY_PROVIDER` até P1 estar concluído. |
| `refund_order_payment` | **Amarelo** | `finance:approve` | `{ store_slug?, order_id, payment_id, amount, reason }` | Idem: nunca simula reembolso em AppyPay live. |
| `list_customers` | Verde | `customers:read` | `{ store_slug?, q?, limit?, offset? }` | Lista clientes com histórico/encomendas no `sales_channel_id` da loja (evita expor clientes de outros tenants!). |
| `get_customer_summary` | Verde | `customers:read` | `{ store_slug?, customer_id }` | Resumo de encomendas do cliente **apenas nesta loja**. |

### 2.5 Descontos e Promoções (`domain: discounts`)

| Tool | Política | Escopo | Input Principal | Execução Interna |
| --- | --- | --- | --- | --- |
| `list_promotions` | Verde | `catalog:read` | `{ store_slug?, limit?, offset? }` | `query.graph` (`promotion`) escopado à loja. |
| `create_promotion` | Verde (percentagem `<= max_discount_percent_auto`, default `20%`) / **Amarelo** (acima do teto ou fixo alto) | `discounts:write` | `{ store_slug?, code, type, value, starts_at?, ends_at?, usage_limit? }` | `createPromotionsWorkflow` (escopado via regras ao `sales_channel_id`/produtos da loja). |
| `update_promotion` | Verde (dentro do teto) / **Amarelo** (acima do teto) | `discounts:write` | `{ store_slug?, promotion_id, ... }` | `updatePromotionsWorkflow`. |
| `delete_promotion` | **Amarelo** | `discounts:write` | `{ store_slug?, promotion_id }` | `mcp_pending_action(delete)` -> `deletePromotionsWorkflow`. |

### 2.6 Temas, Marketplace e Storefront (`domain: themes`)

Reutiliza diretamente `theme-guardrails.ts` e os workflows existentes em `apps/backend/src/workflows/`.

| Tool | Política | Escopo | Input Principal | Execução Interna |
| --- | --- | --- | --- | --- |
| `list_marketplace_themes` | Verde | `themes:read` | `{ store_slug? }` | Lê `theme_release` (`release_status: "published"`) + catálogo de marketplace. |
| `get_store_theme` | Verde | `themes:read` | `{ store_slug?, include_draft?: boolean }` | Lê `theme_installation` da loja ativa (`settings_json`, `draft_settings_json`, `sections_json`, `validation_report`). |
| `validate_theme` | Verde | `themes:read` | `{ settings, sections }` | `validateMindshopTheme(settings, sections)` — retorna score, checks WCAG AA e erros bloqueantes. |
| `update_theme_draft` | Verde | `themes:draft` | `{ store_slug?, settings, sections }` | `updateThemeDraftWorkflow` (só edita o rascunho; nunca altera o storefront ao vivo!). |
| `switch_theme_draft` | Verde | `themes:draft` | `{ store_slug?, theme_id, theme_version? }` | `switchStoreThemeWorkflow` com **`publish_immediately: false` forçado** (nunca publica!). |
| `create_theme_preview_link` | Verde | `themes:read` | `{ store_slug? }` | `signPreviewToken(store.id, store.slug, 900)` (expira em 15 min). |
| `list_theme_publications` | Verde | `themes:read` | `{ store_slug?, limit?, offset? }` | `listAndCountThemePublications` (sem snapshots pesados por defeito). |
| `publish_theme` | **Amarelo** | `themes:publish` | `{ store_slug?, expected_revision? }` | Valida rascunho WCAG AA + cria `mcp_pending_action(theme_publish)`; na aprovação executa `publishThemeWorkflow` com check otimista de revisão. |
| `rollback_theme` | **Amarelo** | `themes:publish` | `{ store_slug?, publication_id }` | Valida que `publication_id` pertence à loja ativa -> cria `mcp_pending_action(theme_publish)` -> `rollbackThemeWorkflow`. |

### 2.7 Media e Notificações (`domain: media` / `notifications`)

| Tool | Política | Escopo | Input Principal | Execução Interna |
| --- | --- | --- | --- | --- |
| `upload_store_image` | Verde | `media:write` | `{ store_slug?, filename, mime_type: "image/png" \| "image/jpeg" \| "image/webp", content_base64, folder }` | Valida magic bytes + tamanho `<= 4 MB` + **bloqueia SVG** -> `fileModule.createFiles` (B2/S3). Falha explicitamente em produção se storage remoto indisponível. |
| `send_order_notification` | Verde (máx. `10/h` por loja) | `notifications:send` | `{ store_slug?, order_id, channel: "whatsapp" \| "email", template }` | Verifica posse -> dispara provider usando **`store.name` dinâmico** (nunca hardcoded `"MyShop"`). |

---

## 3. Resources MCP (Leitura Estruturada para Contexto do Modelo)

URIs canónicas com esquema próprio `myshop://`:

| URI | Descrição | Escopo |
| --- | --- | --- |
| `myshop://context/me` | Perfil do lojista, loja ativa, lojas autorizadas e permissões concedidas. | `mcp:read` |
| `myshop://stores/{slug}/summary` | Resumo operacional da loja, moeda, país e estado de saúde do canal. | `stores:read` |
| `myshop://stores/{slug}/theme/published` | Configuração completa do tema publicado + revisão atual. | `themes:read` |
| `myshop://stores/{slug}/theme/draft` | Configuração do rascunho atual + último relatório WCAG AA. | `themes:read` |
| `myshop://stores/{slug}/theme/guardrails` | Regras de anatomia, pares tipográficos permitidos, limites de contraste e secções. | `themes:read` |
| `myshop://policies/agent-limits` | Resumo estruturado das 3 camadas de autonomia e limites numéricos ativos (espelha `limitacoes-agente-ia.md`). | `mcp:read` |

---

## 4. Prompts MCP Guiados (Experiência Rápida para Lojistas Angolanos)

Prompts pré-construídos que ChatGPT/Claude podem oferecer como atalhos:

| Prompt | Argumentos | Finalidade |
| --- | --- | --- |
| `criar_produto_angola` | `store_slug?`, `nome`, `preco_aoa`, `categoria?` | Guia a criação completa de um produto com descrição persuasiva em português, variantes e preço em AOA (`Kz`), validando stock inicial. |
| `revisar_e_melhorar_tema` | `store_slug?`, `estilo?` | Lê o rascunho atual, propõe ajustes de copy/cores respeitando WCAG AA, grava no rascunho e devolve link de pré-visualização (sem publicar diretamente). |
| `resumo_diario_loja` | `store_slug?` | Resume encomendas recentes, stock baixo, pedidos pendentes de aprovação humana e próximos passos recomendados. |
| `preparar_promocao` | `store_slug?`, `percentagem`, `motivo` | Cria promoção respeitando o teto automático (`<= 20%`) ou explica que precisa de confirmação humana no painel Admin. |
| `trocar_loja_e_consultar` | `store_slug` | Alterna com segurança para a loja especificada e apresenta o estado imediato dessa loja. |
