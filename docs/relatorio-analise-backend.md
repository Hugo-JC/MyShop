# Relatório de Análise Técnica — Backend (`apps/backend`)

**Data da análise:** 2026-12-21  
**Escopo:** Análise estática e arquitetural do repositório com foco no backend Medusa (`@dtc/backend` em `apps/backend`). Nenhum código existente foi alterado durante esta análise.  
**Nota de verificação:** Os testes, lint e build não foram executados nesta etapa (inspeção estática apenas). Referências ao estado de `apps/storefront` e da base de dados provêm do código lido e do relatório anterior (`docs/relatorio-migracao-tenancy.md`).

---

## 1. Resumo Executivo

O backend é uma plataforma **multi-tenant SaaS de e-commerce** construída sobre **Medusa 2.24.2** (TypeScript 6.0.3, Node `>=22.23.4`, Vite 8.4.4, Zod 4.6.7, React 19.3.1), orientada ao mercado angolano (AppyPay GPO/REF, WhatsApp Cloud API, Resend, AOA), com um motor próprio de temas com validação WCAG AA e um painel Admin fortemente customizado (estilo Shopify).

**Pontos fortes da base atual:**
- Separação clara entre módulos custom (`myshop`, `wishlist`), module links, workflows com passos de compensação/rollback e rotas file-based.
- Índices parciais de PostgreSQL bem desenhados em `myshop` (`Migration20261213150000`) e `wishlist` (`Migration20261214100500`) com isolamento por `store_id` e `deleted_at IS NULL`.
- Guardrails de tema (`src/lib/theme-guardrails.ts`) com validação Zod, verificação de contraste WCAG AA e proteção básica contra markup inseguro.
- Existência de `deleteMyshopStoreWorkflow` + `src/lib/store-cleanup.ts` com snapshot de rollback e 13 ficheiros de testes unitários cobrindo helpers críticos.
- Guard automático de schema/índices de pesquisa no arranque (`scripts/ensure-db-schema.cjs`).

**Principais bloqueadores para produção:**
1. **Segurança e isolamento multi-tenant:** middlewares de escopo de tenant operam em modo *fail-open* quando o tenant não é resolvido; filtro de pedidos feito pós-query; CORS/Host aceitam qualquer `*.run.app` mesmo em produção; upload aceita SVG sem sanitização; segredos `REVALIDATE_SECRET` e `MYSHOP_SSR_SECRET` não são validados em produção; rota do allowlist Google OAuth não coincide com o padrão Medusa 2.x.
2. **Pagamentos (AppyPay) incompletos:** `capturePayment`, `refundPayment` e `cancelPayment` são stubs; fallback de referência usa segredo HMAC hardcoded (`"myshop-ref"`); webhook mantém idempotência apenas em memória, hardcoda o provider `appypay-gpo_appypay` e ignora falhas ao emitir eventos.
3. **Filas BullMQ sem consumidores:** não existe nenhum `Worker` em todo o `apps/backend/src`. Jobs enfileirados em Redis ficam parados indefinidamente e o endpoint de saúde reporta Redis/BullMQ como `"live"` mesmo com `REDIS_SUPPORTS_LUA !== "true"`.
4. **Inconsistências de dados e domínio:** `overview` soma receita apenas dos últimos 12 pedidos sem filtrar moeda nem cancelamentos; seed inicial ainda configura Europa/Dinamarca (`dk`, `eur`, `usd`, `pp_system_default`) em vez de Angola (`ao`, `aoa`, AppyPay); default `'dk'` repetido em model, migration duplicada e workflow de provisionamento; patch hardcoded para `slug: "capshop"`.
5. **Dualidade de namespaces e mocks no Admin:** coexistência de `/admin/myshop/*` + `/admin/mystore/*` e `/store/myshop/*` + `/store/mystore/*`; rotas Admin (`planos`, `admin-api.ts`, `settings/stores`) usam checkout simulado ou fallback silencioso para `sandbox-store` em `localStorage`.

---

## 2. Inventário da Arquitetura Atual

### 2.1 Monorepo e Tooling
- **Workspaces:** `apps/backend`, `apps/storefront`, `apps/myshop`.
- **Ambiguidade de gestor de pacotes:** a raiz contém `bun.lock` **e** `pnpm-workspace.yaml` (sem `pnpm-lock.yaml` nem `package-lock.json`). Os scripts no `package.json` raiz apontam apenas para `apps/storefront` (não cobrem o backend).
- **Dependências principais do backend (`apps/backend/package.json`):** `@medusajs/medusa` `2.24.2`, `bullmq` `6.7.15`, `ioredis` `6.2.0`, `helmet` `9.0.0`, `zod` `4.6.7`, `typescript` `6.0.3`, `vite` `8.4.4`, `react` `19.3.1`.
- **Configuração TypeScript (`apps/backend/tsconfig.json`):** `strictNullChecks: true`, `module: Node16`, `ignoreDeprecations: "6.0"`, sem `strict: true` completo.
- **ESLint (`apps/backend/eslint.config.ts`):** usa `@medusajs/eslint-plugin` (`recommended`).
- **Observabilidade (`apps/backend/instrumentation.ts`):** OpenTelemetry totalmente comentado/desativado.
- **Testes:** 13 ficheiros de testes unitários em `src/lib/__tests__/` e `src/admin/lib/__tests__/`. **Zero** testes de integração HTTP ou de módulos em `apps/backend/integration-tests/` (contém apenas `setup.js`).

### 2.2 Módulos Custom e Modelos de Dados

| Módulo | Ficheiro | Modelos | Migrações |
| --- | --- | --- | --- |
| `myshop` | `src/modules/myshop/` | `myshop_store`, `store_domain`, `theme_release`, `theme_installation`, `theme_publication` | `Migration20261213095041`, `Migration20261213150000`, `Migration20261214100000`, `Migration20261215095631` |
| `wishlist` | `src/modules/wishlist/` | `wishlist`, `wishlist_item` | `Migration20261213095309`, `Migration20261213150500`, `Migration20261214100500` |

### 2.3 Module Links (`src/links/`)
- `myshop-store-medusa-store.ts` (`myshop_store` <-> `store`)
- `myshop-store-sales-channel.ts` (`myshop_store` <-> `sales_channel`)
- `wishlist-customer.ts` (`wishlist` <-> `customer`)
- `wishlist-item-product.ts` (`wishlist_item[]` <-> `product`)

### 2.4 Providers Custom
- **Pagamento:** `src/modules/appypay-payment/` — exporta `AppyPayGpoProviderService` (`appypay-gpo`) e `AppyPayRefProviderService` (`appypay-ref`), registado em `medusa-config.ts` com `id: "appypay"`.
- **Notificações:**
  - `src/modules/whatsapp-notification/service.ts` (Meta Cloud API)
  - `src/modules/resend-notification/service.ts` (Resend API)
- **Ficheiros (condicional):** `file-s3` configurado para Backblaze B2 / S3-R2 quando variáveis estão presentes.
- **Auth (condicional):** `auth-google` para utilizadores Admin.

### 2.5 Workflows e Steps (`src/workflows/`)
- **Lojas:** `provision-myshop-store.ts`, `update-myshop-store.ts`, `update-store-status.ts`, `delete-myshop-store.ts`
- **Temas:** `update-theme-draft.ts`, `publish-theme.ts`, `switch-store-theme.ts`, `rollback-theme.ts`
- **Wishlist:** `add-to-wishlist.ts`, `remove-from-wishlist.ts`, `merge-wishlist.ts`
- **Steps (15):** `add-wishlist-item`, `create-myshop-store`, `create-store-domain`, `create-theme-installation`, `ensure-store-sales-channel`, `ensure-wishlist`, `merge-guest-wishlist`, `publish-theme`, `remove-wishlist-item`, `rollback-theme`, `save-theme-draft`, `switch-theme`, `update-myshop-store`, `upsert-store-primary-domain`, `validate-theme`.

### 2.6 Rotas de API

**Admin (`/admin/mystore/*` — namespace principal):**
- `overview`
- `health` (`GET` estado, `POST` retry de fila)
- `stores` (`GET`, `POST`), `stores/[id]` (`GET`, `PATCH`, `DELETE`), `stores/[id]/status`, `stores/[id]/preview-token`, `stores/[id]/publications`, `stores/[id]/theme/*` (`draft`, `switch`, `rollback`)
- `themes` (`GET`), `themes/validate` (`POST`)
- `marketplace` (`GET`), `marketplace/apply` (`POST`)
- `orders/[id]/notify` (`POST`)
- `uploads` (`POST`)
- `integrations/appypay/test` (`POST`)
- `integrations/search/reindex` (`POST`)

**Admin (`/admin/myshop/*` — namespace legado/duplicado):**
- `stores` (`GET`, `POST`), `stores/[id]`
- `themes`
- `middlewares.ts` (re-exporta schemas de `../mystore/middlewares`)

**Store (`/store/mystore/*` e `/store/myshop/*`):**
- `/store/mystore/products` (`GET`)
- `/store/mystore/theme` (`GET`) e `/store/mystore/themes`
- `/store/mystore/wishlist` (`GET`), `wishlist/items`, `wishlist/merge`
- `/store/customers/me/wishlist` (rota paralela de wishlist autenticada)
- `/store/myshop/stores` (`GET` diretório público) e `/store/myshop/stores/[slug]`
- `/store/myshop/theme` (wrapper de depreciação que encaminha para `/store/mystore/theme`) e `/store/myshop/themes`
- `/store/myshop/webhooks/appypay` (`POST`)

### 2.7 Subscribers, Jobs, Search e Scripts
- **Subscribers (`src/subscribers/`):**
  - `order-notifications.ts` (subscreve `order.placed`, `order.fulfillment_created`, `payment.captured`)
  - `store-sync.ts`
  - `catalog-cache-invalidation.ts`
- **Jobs (`src/jobs/`):**
  - `reconcile-catalog-cache-and-search.ts`
- **Search (`src/search/`):**
  - `product.ts`
- **Migration scripts (`src/migration-scripts/`):**
  - `initial-data-seed.ts`, `region-store-policies.ts`, `seed-myshop-themes.ts`
- **Exec scripts (`src/scripts/`):**
  - `reindex-search.ts`, `seed-demo-products.ts`, `sync-myshop-stores.ts`
- **Shell/DB scripts (`apps/backend/scripts/`):**
  - `ensure-db-schema.cjs`, `db-schema-check-lib.cjs`, `generate-admin-icon-css.mjs`

### 2.8 Extensões do Painel Admin (`src/admin/`)
Injetadas via plugin Vite em `medusa-config.ts` (`shopify-theme.css`, `src/admin/shell/index.tsx`). Rotas custom: `analytics`, `catalog-studio`, `discounts-studio`, `drafts`, `markets`, `myshop-hub`, `planos`, `selecionar-loja`, `settings` (`stores`, `integrations`, `payments`), `themes`.

---

## 3. Achados Detalhados por Severidade

### 3.1 Crítico

| ID | Ficheiro(s) | Achado | Impacto |
| --- | --- | --- | --- |
| C1 | `src/lib/tenant-guard.ts` | `enforceTenantProductScopeMiddleware`, `enforceTenantCartScopeMiddleware`, `enforceTenantOrderScopeMiddleware` e `enforceTenantSearchScopeMiddleware` fazem *fail-open* (`return next()`) quando `tenant` não é resolvido. | Bypass potencial do isolamento multi-tenant caso o middleware de contexto falhe ou seja omitido numa rota. |
| C2 | `src/lib/security.ts:221-228, 530-536` | `isOriginAllowed` aceita qualquer origem `https://*.run.app` e `isTrustedHost` confia incondicionalmente em qualquer `*.run.app`, `*.mystore.local`, `*.mindshop.local`, mesmo em produção. | Superfície aberta a CORS/Host spoofing a partir de qualquer serviço alojado no Cloud Run. |
| C3 | `src/lib/env.ts:201-218` | A validação de produção rejeita `"change-me"` para `JWT_SECRET`, `COOKIE_SECRET` e `PREVIEW_SECRET`, mas **omite** `REVALIDATE_SECRET` e `MYSHOP_SSR_SECRET`. | Em produção, a app pode arrancar com segredos default públicos para revalidação de cache e chamadas SSR. |
| C4 | `src/api/admin/mystore/uploads/route.ts` | Aceita `image/svg+xml` sem sanitização; silencia erros de `fileModule.createFiles` (linhas 104–106) caindo em disco local efémero; constrói URL de fallback usando `req.get("host")` não validado (linha 120); não valida se `store_slug` existe. | Stored XSS via SVG, perda de ficheiros em containers efémeros e possível poisoning de URLs/path scoping. |
| C5 | `src/api/middlewares.ts:78-84` | O allowlist do Google OAuth está associado a `POST /auth/google/user`, que não corresponde ao padrão de rotas de autenticação do Medusa 2.x (`/auth/user/google`). | A restrição de utilizadores Admin por allowlist pode nunca ser executada. (Requer confirmação contra a versão instalada `@medusajs/auth`). |

### 3.2 Alto

| ID | Ficheiro(s) | Achado | Impacto |
| --- | --- | --- | --- |
| A1 | `src/modules/appypay-payment/service.ts` | `capturePayment`, `refundPayment` e `cancelPayment` são stubs (apenas devolvem timestamps sem chamar a API da AppyPay). `authorizePayment` devolve `AUTHORIZED` incondicionalmente para fallback/simulação (linhas 173–180). | Impossibilidade de operar reembolsos, capturas ou cancelamentos reais em produção; risco de pedidos marcados como autorizados sem pagamento real. |
| A2 | `src/lib/appypay.ts:136, 439` | Segredo HMAC hardcoded `"myshop-ref"` usado para gerar referências determinísticas e também como fallback **em modo live** caso `refData?.referenceNumber` não venha na resposta. | Referências previsíveis/inválidas em produção em vez de falhar explicitamente. |
| A3 | `src/api/store/myshop/webhooks/appypay/route.ts` | Idempotência via `Set` em memória (`processedWebhookKeys`), limpo por inteiro ao atingir 2000 entradas; linha 87 hardcoda `provider: "appypay-gpo_appypay"` (ignora `appypay-ref_appypay`); linha 80 só emite evento se `session_id` existir (ignora `merchantTransactionId`); linhas 96–100 engolem erros e respondem `200 OK`. | Processamento duplicado após restart/múltiplas réplicas, perda silenciosa de confirmações de pagamento por referência e erros não retentados pelo gateway. |
| A4 | `src/lib/queue.ts` (e todo o `src/`) | **Zero BullMQ `Worker` processors** existem em `apps/backend/src`. | Todos os jobs enviados para `theme-snapshots`, `wishlist-analytics` e `cart-recovery` quando `REDIS_SUPPORTS_LUA=true` nunca são consumidos. |
| A5 | `src/lib/tenant-guard.ts:506-534` | `enforceTenantOrderScopeMiddleware` faz monkey-patch a `res.json` para filtrar pedidos **após** a query à BD e devolve `count: filtered.length`. Além disso, `storeTenantContextMiddleware` valida `sales_channel_id` (singular) e não `sales_channel_ids` (plural). | Paginação quebrada, fuga de contagem/performance em clientes com muitos pedidos e possível contorno via array de sales channels. |
| A6 | `src/api/store/mystore/products/route.ts` | Define `Cache-Control: public, max-age=30...` **sem cabeçalho `Vary`**; lê `publishableChannelId` (linhas 115–120) sem o utilizar; usa `$ilike: %${validated.q}%` sem escapar wildcards `%`/`_`; `PRICE_SORT_SCAN_WINDOW = 250` trunca a ordenação por preço. | Risco de *cross-tenant cache poisoning* em CDNs quando o tenant chega via header, resultados imprecisos de ordenação acima de 250 produtos e buscas ineficientes/abusáveis. |
| A7 | `src/api/admin/mystore/overview/route.ts` | `grossRevenueAoa` soma apenas os **últimos 12 pedidos** (`take: 12`), sem filtrar `currency_code === "aoa"` e incluindo pedidos cancelados/reembolsados. Carrega todas as `ThemeInstallation` sem paginação e limita lojas a 50 reportando `stores_total: stores.length`. | Métricas financeiras e operacionais incorretas no painel principal. |
| A8 | `src/api/admin/mystore/integrations/appypay/test/route.ts:22` | Passa `allowSimulation: true` incondicionalmente no endpoint de teste de conectividade. | O teste pode reportar sucesso simulado mesmo em ambiente de produção com credenciais quebradas. |
| A9 | `src/lib/security.ts:104-109` | `resolveClientKey` confia no primeiro IP de `x-forwarded-for`. | Possível bypass de rate limiting se o proxy reverso não limpar/reescrever o header. |
| A10 | `scripts/db-schema-check-lib.cjs:127` | Usa `ssl: { rejectUnauthorized: false }` sempre que `sslmode` é diferente de `disable`. | Desativa verificação de certificado TLS na ligação do guard de schema à base de dados. |

### 3.3 Médio

| ID | Ficheiro(s) | Achado |
| --- | --- | --- |
| M1 | `src/lib/tenant-resolution.ts:82, 200-214` | Default `country_code` é `"dk"` (resto do starter europeu). `resolveTenantBySlug` re-valida `verifySalesChannelIsolation` em cada cache hit, enquanto `resolveTenantByHost` não re-valida. |
| M2 | `src/lib/queue.ts:126-129`, `src/lib/integrations-status.ts:152-161, 273-282`, `src/lib/cache.ts:219` | Falsos positivos de estado `"live"`/`"bullmq-redis"`/`"redis"`: `queue.ts` e `integrations-status.ts` não verificam `REDIS_SUPPORTS_LUA === "true"`; `cache.ts` não verifica prontidão real da ligação Redis. |
| M3 | `src/subscribers/order-notifications.ts` e `src/api/admin/mystore/orders/[id]/notify/route.ts` | Hardcodam `storeName: "MyShop"` em vez do nome da loja tenant; `order-notifications.ts` regista jobs na fila `"cart-recovery"` (nome errado e sem worker); subscreve `["order.placed", "order.fulfillment_created", "payment.captured"]`, omitindo `"shipment.created"` (apesar de o tratar na linha 84) e podendo disparar notificações duplicadas entre `order.placed` e `payment.captured`. |
| M4 | `src/lib/appypay.ts` e `src/lib/notifications.ts` | Chamadas externas `fetch` sem timeout / `AbortController`. Além disso, `appypay.ts:353` tem ternário redundante `input.method === "GPO" ? "Pending" : "Pending"`. |
| M5 | `src/lib/theme-guardrails.ts:154` | `SectionInstanceSchema.settings` aceita `z.record(z.string(), z.unknown())` sem limite de tamanho, profundidade ou sanitização contra XSS em campos arbitrários de secção. |
| M6 | `src/api/admin/mystore/marketplace/apply/route.ts:24-39` e `marketplace/route.ts:26-27` | `apply` aceita `requestedVersion` sem confirmar que essa versão existe em `releases` antes de chamar o workflow. `GET /marketplace` lê todas as `ThemeInstallation` sem paginação e trunca `stores` e `releases` em 50. |
| M7 | `src/workflows/steps/publish-theme.ts` e `src/workflows/steps/switch-theme.ts` | Incremento de `published_revision` feito em modo *read-modify-write* sem lock otimista/pessimista (condição de corrida em publicações simultâneas). |
| M8 | `src/workflows/delete-myshop-store.ts` e `src/lib/store-cleanup.ts` | Em caso de falha parcial, a compensação não recria remote links descartados, wishlists removidas nem o sales channel dedicado apagado. |
| M9 | `src/lib/store-sync.ts` | Usa domínio placeholder `"myshop.local"`, associa `"flagship-store"` não linkada, trunca em `take: 200` lojas e silencia erros de link/update. |
| M10 | `src/api/admin/mystore/integrations/search/reindex/route.ts` | Pagina apenas `take: 500` produtos (sem loop) e enfileira metadados na fila `"theme-snapshots"`. |
| M11 | `src/jobs/reconcile-catalog-cache-and-search.ts` | Apesar do nome, apenas incrementa a versão da cache do catálogo — **não** reindexa a pesquisa. |
| M12 | `src/search/product.ts:125-129` | 5 `TODO`s para eventos em falta (price lists, `linkProductsToSalesChannelWorkflow`, `batchLinkProductsToCategoryWorkflow`, `upsertVariantPricesWorkflow`), causando dessincronização do índice de pesquisa. |
| M13 | `src/api/admin/mystore/uploads/route.ts` | Upload em JSON base64 (`max: 6_500_000` caracteres) em vez de multipart streaming, e passa `buffer.toString("binary")` para `fileModule.createFiles` (validar compatibilidade com `file-s3`). |
| M14 | `src/api/admin/mystore/middlewares.ts:59, 101` | `ProvisionStoreSchema` e `UpdateStoreSchema` validam `primary_domain` apenas como `min(3).max(120)`, sem validação de hostname válido. |
| M15 | `src/lib/wishlist-helper.ts:159-165, 331` | Trata `auth_context` sem `actor_type` como `"customer"`; quando `salesChannelId` é `null`, `readHydratedWishlist` não filtra produtos por canal de venda. |

### 3.4 Baixo / Dívida Técnica

| ID | Ficheiro(s) | Achado |
| --- | --- | --- |
| B1 | `src/modules/myshop/migrations/Migration20261214100000.ts` e `Migration20261215095631.ts` | Migração duplicada para a coluna `default_country_code` (ambas com `DEFAULT 'dk'` e `IF NOT EXISTS`). |
| B2 | `src/migration-scripts/initial-data-seed.ts`, `src/workflows/provision-myshop-store.ts:42`, `src/api/store/myshop/stores/route.ts:44` | Herança do starter europeu: seed cria região Europe (`dk`, `gb`, `de`, ...), moedas `eur`/`usd`, `European Warehouse` em Copenhaga e apenas `pp_system_default` — sem região Angola (`ao`), moeda `aoa` ou providers AppyPay. Default `"dk"` também persiste no workflow e no diretório público. |
| B3 | `src/scripts/sync-myshop-stores.ts:16-28` | Patch hardcoded específico para o tenant `slug: "capshop"` forçando `default_country_code: "ao"`. |
| B4 | `/admin/myshop/*`, `/admin/mystore/*`, `/store/myshop/*`, `/store/mystore/*`, `src/lib/tenant-slugs.ts` | Duplicação de namespaces e helpers de slug; `store/mystore/wishlist/route.ts` duplica resolução de tenant manualmente e coexiste com `store/customers/me/wishlist`. |
| B5 | `src/admin/routes/planos/page.tsx`, `src/admin/lib/admin-api.ts`, `src/admin/routes/settings/stores/page.tsx` | Página de planos é um checkout simulado (`setTimeout`) sem API de billing no backend. `admin-api.ts` e `settings/stores` fazem fallback silencioso para `sandbox-store` (`localStorage`) em caso de erro de rede/API. |
| B6 | `src/api/admin/mystore/overview/route.ts` vs Admin Hub | Checklist do `overview` omite `catalog-ready`, `resend` e `meilisearch` (o Hub espera pelo menos `catalog-ready`). |
| B7 | `src/search/product.ts` e `src/migration-scripts/initial-data-seed.ts` | Uso de ponto e vírgula viola a convenção sem ponto e vírgula do `AGENTS.md`. |
| B8 | Raiz do monorepo | Coexistência de `bun.lock` e `pnpm-workspace.yaml`; scripts raiz não contemplam o backend. |
| B9 | `src/lib/theme-guardrails.ts` presets | `OFFICIAL_THEME_PRESETS` referencia imagens `/images/hero_*.jpg` e `/images/story_*.jpg` que não existem em `apps/backend/public/` (apenas `myshop-icon-dark.svg` está lá — confirmar que são servidas pelo storefront). |
| B10 | `apps/backend/integration-tests/` | Inexistência de testes de integração HTTP/módulos para validar isolamento multi-tenant, webhooks e migrations em PostgreSQL real. |

---

## 4. Síntese por Domínio

### 4.1 Segurança e Isolamento Multi-Tenant
- O desenho base com `myshop_store` -> `sales_channel_id` + índices parciais por `store_id` é sólido.
- As lacunas concentram-se em defesa em profundidade: converter middlewares de escopo para **fail-closed**, corrigir `Vary` na cache pública de produtos, fechar `*.run.app` em produção, validar `REVALIDATE_SECRET`/`MYSHOP_SSR_SECRET`, bloquear ou sanitizar SVG no upload, corrigir a rota do middleware Google OAuth e mover o filtro de pedidos para a query da base de dados.
- Vale também auditar se `POST /store/carts/:id` permite sobrescrever `metadata.myshop_store_id` a partir do cliente.

### 4.2 Integrações Externas

| Integração | Estado Real | Lacunas Principais |
| --- | --- | --- |
| **AppyPay (GPO / REF)** | Parcial | Sem capture/refund/cancel reais; fallback HMAC hardcoded; webhook em memória e com provider fixo; sem timeout; teste com `allowSimulation: true`. |
| **WhatsApp (Meta Cloud)** | Funcional (com ressalvas) | Sem timeout de `fetch`; `storeName` hardcoded como `"MyShop"`; disparo via subscriber com eventos desalinhados. |
| **Resend (Email)** | Funcional (com ressalvas) | Sem timeout de `fetch`; `storeName` hardcoded como `"MyShop"`; não aparece no checklist de `overview`. |
| **Backblaze B2 / S3** | Condicional | Erro de `createFiles` silenciado com fallback local efémero; SVG sem sanitização; validar encoding `"binary"` vs Buffer/base64. |
| **Redis / BullMQ** | Incompleto | Zero `Worker` processors; falsos positivos de `"live"` quando `REDIS_SUPPORTS_LUA !== "true"`. |
| **Search (Postgres / Meilisearch)** | Parcial | 5 TODOs de eventos em `search/product.ts`; job de reconciliação não reindexa; reindex admin limitado a 500 produtos. |

### 4.3 Base de Dados e Performance
- As migrações atuais de `myshop` e `wishlist` têm bons índices compostos e parciais.
- Os principais gargalos de escala e exatidão são: `listThemeInstallations({})` sem paginação em `overview` e `marketplace`, `take: 50` / `take: 200` / `take: 500` silenciosos, janela de 250 produtos na ordenação por preço, e filtragem de pedidos em memória pós-query.
- A duplicação de `default_country_code` entre `Migration20261214100000` e `Migration20261215095631` não deve ser reescrita (regra de migrações aplicadas), mas futuras alterações devem alinhar o default para `"ao"` em nova migração.

---

## 5. Plano de Ação Priorizado

### P0 — Bloqueadores de Segurança e Produção
1. Tornar os middlewares de escopo em `src/lib/tenant-guard.ts` *fail-closed* e validar `sales_channel_ids` (plural); mover filtro de pedidos para a query da BD.
2. Restringir `isOriginAllowed` e `isTrustedHost` (`src/lib/security.ts`) por allowlist explícita em produção; ajustar `resolveClientKey` ao proxy real.
3. Incluir `REVALIDATE_SECRET` e `MYSHOP_SSR_SECRET` na verificação de produção em `src/lib/env.ts`.
4. Confirmar e corrigir o path do allowlist Google OAuth em `src/api/middlewares.ts`.
5. Endurecer `src/api/admin/mystore/uploads/route.ts`: bloquear SVG (ou sanitizar), falhar explicitamente se storage remoto falhar em produção, validar `store_slug` e não confiar em `req.get("host")`.
6. Adicionar `Vary` correto em `src/api/store/mystore/products/route.ts` (ou remover cache `public` quando o tenant vier por header) e escapar wildcards `%`/`_`.
7. Corrigir AppyPay: remover fallback HMAC hardcoded em modo live, desativar `allowSimulation: true` no endpoint de teste em produção, adicionar timeouts (`AbortController`), persistir idempotência do webhook na BD/Redis, suportar `appypay-ref_appypay` + `merchantTransactionId` e não engolir erros no webhook.

### P1 — Confiabilidade, Dados e Arquitetura
8. Implementar `Worker` processors para as filas BullMQ (ou simplificar para execução síncrona/Medusa events enquanto não houver worker ativo) e corrigir os falsos positivos de saúde (`REDIS_SUPPORTS_LUA` e prontidão do Redis).
9. Corrigir `src/api/admin/mystore/overview/route.ts`: agregação real de receita filtrada por moeda e status, paginação e alinhamento do checklist (`catalog-ready`, `resend`, `meilisearch`).
10. Corrigir `capturePayment`, `refundPayment` e `cancelPayment` no `appypay-payment` (ou bloquear operações não suportadas explicitamente).
11. Alinhar o domínio de negócio para Angola: nova migração/seed com região `ao`, moeda `aoa`, providers AppyPay e default `"ao"`, removendo o patch hardcoded de `"capshop"`.
12. Corrigir subscribers de notificação (`storeName` dinâmico, incluir `shipment.created`, deduplicar confirmações) e implementar paginação/reconciliação real de pesquisa.
13. Adicionar verificação otimista de concorrência (`published_revision`) nos workflows de tema e validação de `requestedVersion` em `marketplace/apply`.
14. Validar/restringir `SectionInstanceSchema.settings` em `theme-guardrails.ts` e corrigir validação de hostname em `primary_domain`.

### P2 — Limpeza Técnica, Testes e Consistência
15. Consolidar namespaces (`/admin/myshop/*` e `/store/myshop/*` -> `/mystore/*` ou vice-versa), remover `src/lib/tenant-slugs.ts` e eliminar duplicação na rota de wishlist.
16. Definir um único gestor de pacotes/lockfile na raiz (`bun.lock` vs `pnpm-workspace.yaml`) e adicionar scripts do backend ao `package.json` raiz.
17. Remover fallbacks silenciosos para `sandbox-store` no painel Admin (deixando erro explícito em produção) e substituir ou marcar o checkout de `planos` até existir API de billing real.
18. Melhorar `store-cleanup` para compensação completa e cobrir `search/product.ts` com os eventos em falta.
19. Criar testes de integração HTTP/módulos em `apps/backend/integration-tests/` cobrindo isolamento multi-tenant, webhook AppyPay, uploads e fluxos de tema com PostgreSQL real.
