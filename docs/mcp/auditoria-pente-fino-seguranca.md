# Auditoria Pente Fino e Prontidão de Segurança (Pré-MCP)

**Data:** 2026-12-21  
**Complementa:** [`../arquivo/relatorio-analise-backend.md`](../arquivo/relatorio-analise-backend.md)  
**Objetivo:** Consolidar todos os achados de segurança, isolamento multi-tenant e compatibilidade técnica do `apps/backend` que **precisam de correção ou decisão antes de expor ferramentas de escrita a agentes de IA remotos via MCP**.

---

## 1. Novos Achados Descobertos no Pente Fino

Além dos achados registados em `relatorio-analise-backend.md`, a segunda inspeção linha-a-linha revelou **seis riscos adicionais** diretamente relevantes para um servidor MCP remoto:

| ID | Severidade | Localização Exata | Achado | Impacto com Agentes de IA / Remoto |
| --- | --- | --- | --- | --- |
| **PF-1** | **Crítico** | `src/lib/tenant-guard.ts:130-141, 440-467` | `enforceTenantCartScopeMiddleware` força `sales_channel_id` e `metadata.myshop_store_id` apenas em `POST /store/carts`, mas **não remove nem bloqueia** esses campos em `POST /store/carts/:id` (atualização de carrinho). Além disso, `isResourceOwnedByTenant` avalia `metadata.myshop_store_id` **antes** de `sales_channel_id`. | Um cliente pode tentar sobrescrever `metadata.myshop_store_id` num carrinho existente para alterar o dono lógico do recurso. |
| **PF-2** | **Alto** | `src/api/middlewares.ts:61-68` vs `src/api/store/myshop/webhooks/appypay/route.ts` | `storeTenantContextMiddleware` é aplicado globalmente a `/store/*`, incluindo o webhook da AppyPay. Se um pedido de webhook trouxer um header `x-myshop-tenant` ou `?tenant=` inválido/conflituoso, o middleware bloqueia a callback com `403`/`404` antes de chegar ao handler. | Risco de rejeição de webhooks legítimos de pagamento ou acoplamento indevido de callback gateway ao contexto de storefront. |
| **PF-3** | **Alto** | `src/lib/security.ts:218-228` | `isOriginAllowed` autoriza **incondicionalmente** qualquer `http://localhost:*`, `http://127.0.0.1:*` e qualquer `https://*.run.app` **mesmo quando `NODE_ENV === "production"`**. | Qualquer serviço público em Cloud Run (ou origem local) passa o `originGuardMiddleware` em endpoints mutáveis de `/admin/*` e `/store/*`. |
| **PF-4** | **Alto** | `src/api/middlewares.ts:118-124` + `src/lib/security.ts:111-113` | `adminMystoreRateLimiter` corre antes do middleware de autenticação do Medusa, pelo que `req.auth_context?.actor_id` tende a ser `undefined`; combinado com `x-forwarded-for` (primeiro IP), o rate limit de Admin fica facilmente contornável ou partilhado por NAT/proxy. | Num futuro gateway MCP ou APIs Admin intensivas de IA, rate limits por IP/proxy falham em isolar agentes abusivos por utilizador/loja. |
| **PF-5** | **Médio** | `src/lib/security.ts:27-31, 543` | `getRateLimitRedis()` usa `enableReadyCheck: false` e `getRateLimitStats()` reporta `"redis"` apenas pela existência do objeto fora de cooldown, sem confirmar ligação `status === "ready"`. | Diagnósticos de saúde enganadores e perda silenciosa de rate limit distribuído em arranques frios ou Redis indisponível. |
| **PF-6** | **Médio** | `src/api/admin/mystore/stores/[id]/theme/switch/route.ts` + `src/workflows/steps/switch-theme.ts` | `switchThemeStep` aceita `publish_immediately?: boolean`, e `POST /admin/mystore/marketplace/apply` assume `publish_immediately = true` por defeito (`route.ts:20`). | No MCP, expor `switch` ou `marketplace/apply` sem interceptação publicaria imediatamente em produção, violando a regra de aprovação humana em 2 passos. |

### Confirmação de Achado Anterior

- **`POST /auth/google/user` (`src/api/middlewares.ts:78-84`) vs `medusa-config.ts:146-154`:** Confirmado. O provider `@medusajs/medusa/auth-google` está registado para o ator `user` (`authMethodsPerActor.user = ["emailpass", "google"]`), cujo fluxo no Medusa 2.x utiliza `/auth/user/google` e `/auth/user/google/callback`. O matcher atual `POST /auth/google/user` deve ser validado contra o pacote `@medusajs/medusa` instalado e corrigido no arranque do Plano 2 antes de qualquer consentimento OAuth 2.1 usar contas Google.

---

## 2. Gate de Compatibilidade Técnica (Zod 4 + CJS/ESM + MCP SDK)

Inspeção direta de `apps/backend/package.json` e `apps/backend/tsconfig.json`:

| Dependência / Config | Estado Atual no Backend | Implicação para o MCP |
| --- | --- | --- |
| **Zod** | `zod: "4.6.7"` (e re-export `@medusajs/framework/zod`) | **Não usar `@modelcontextprotocol/sdk` v1.x antigo** com APIs internas do Zod v3 (`_parse`, `_def`), pois falha em runtime com Zod 4. Adotar os **pacotes split v2** (`@modelcontextprotocol/server`, `@modelcontextprotocol/node`, `@modelcontextprotocol/express`) com suporte nativo a **Standard Schema / Zod 4**. |
| **TypeScript / Módulos** | `typescript: "6.0.3"`, `module: "Node16"`, `moduleResolution: "Node16"`, sem `"type": "module"` em `package.json` | O backend Medusa compila e corre em CommonJS. No arranque do Plano 2, fazer um *smoke check* imediato de resolução (`require` / `await import()`) dos pacotes `@modelcontextprotocol/*`. Ver decisão arquitetural em `arquitetura-mcp-remoto.md` §3. |
| **Node.js** | `engines.node: ">=22.23.4"` | Suporta nativamente `node:crypto` (PKCE, `timingSafeEqual`, `randomBytes`), `fetch` com `AbortSignal.timeout()` e `import()` dinâmico de ESM. |
| **BullMQ / Redis** | `bullmq: "^6.7.15"`, `ioredis: "^6.2.0"`, `REDIS_SUPPORTS_LUA` default `false` | **Não depender de BullMQ para aprovação humana nem auditoria MCP**, pois não há `Worker` processors no projeto. Usar **PostgreSQL** como fonte de verdade durável para grants, tokens, aprovações pendentes e auditoria, e Redis apenas como aceleração opcional (rate limit / revogação quente). |
| **Express** | Gerido internamente pelo `@medusajs/framework/http` | Evitar montar Express paralelo na porta 3000; registar endpoints via rotas file-based do Medusa (`/mcp`, `/.well-known/*`, `/oauth/*`) ou avaliar serviço satélite apenas se houver bloqueio ESM/middleware body-parser. |

---

## 3. Lista Consolidada de Bloqueadores P0 (Hardening Obrigatório no Início do Plano 2)

Nenhum conector MCP externo deve ser exposto em ambiente público antes de fechar estes **8 critérios de aceitação**:

| # | Item | Origem | Critério de Aceitação Testável |
| --- | --- | --- | --- |
| **P0-1** | **Tenant Guards *fail-closed*** | `relatorio-analise-backend.md` C1/A5 + **PF-1** | Middlewares de `/store/products*`, `/store/carts*`, `/store/orders*` e `/store/search` exigem tenant válido (ou regra explícita para rotas públicas); `sales_channel_ids` (plural) validado; `POST /store/carts/:id` remove/rejeita alteração de `sales_channel_id` e `metadata.myshop_*`; filtro de encomendas movido para a query da BD (sem monkey-patch de `res.json`). |
| **P0-2** | **CORS e Host allowlist estrita em produção** | C2 + **PF-3** | Em `NODE_ENV=production`, `isOriginAllowed` e `isTrustedHost` deixam de aceitar wildcard `*.run.app`, `localhost` e `127.0.0.1` por defeito — apenas domínios em `STORE_CORS`/`ADMIN_CORS`/`AUTH_CORS` e `store_domain` verificados. |
| **P0-3** | **Validação completa de segredos em produção** | C3 | `src/lib/env.ts` rejeita `"change-me"` (e valores vazios/curtos) para `JWT_SECRET`, `COOKIE_SECRET`, `PREVIEW_SECRET`, `REVALIDATE_SECRET`, `MYSHOP_SSR_SECRET` **e** o novo `MCP_TOKEN_PEPPER` / chaves de assinatura OAuth (`MCP_OAUTH_SIGNING_KEY`). |
| **P0-4** | **Allowlist Google OAuth verificada** | C5 | Confirmar rota real de `@medusajs/medusa/auth-google` e garantir teste de rejeição (`403`) para conta Google fora de `ADMIN_GOOGLE_ALLOWED_EMAILS`/`DOMAINS`. |
| **P0-5** | **Uploads endurecidos** | C4 | Bloquear `image/svg+xml` (ou exigir sanitização estrita), falhar explicitamente em produção se B2/S3 falhar (sem fallback local efémero), validar que `store_slug` existe na BD e não construir URL pública com `req.get("host")` não confiável. |
| **P0-6** | **Cache pública segura (`Vary`) e escape LIKE** | A6 | Em `GET /store/mystore/products`, definir `Vary` adequado (incluindo `x-myshop-tenant`, `x-mystore-tenant`, `Host`) ou usar `private` quando tenant vem por header; escapar `%` e `_` em `$ilike`. |
| **P0-7** | **Rate limit fiável e webhook isolado** | A9 + **PF-2** + **PF-4** | Extrair IP respeitando `trust proxy` real, fazer bypass limpo de `storeTenantContextMiddleware` para `/store/myshop/webhooks/*`, e aplicar rate limit por `(actor_id / client_id / store_id)` no gateway MCP. |
| **P0-8** | **AppyPay e webhooks endurecidos** | A1/A2/A3/A8 | Remover fallback HMAC hardcoded `"myshop-ref"` em modo live; desativar `allowSimulation: true` em produção no teste; timeouts (`AbortSignal.timeout`) em todos os `fetch`; persistir idempotência do webhook em PostgreSQL (ou Redis quando pronto); suportar `appypay-ref_appypay` + `merchantTransactionId`; não engolir erros com `200 OK`. |

---

## 4. Itens P1 Recomendados (Em Paralelo ou Logo Após o MVP MCP)

- **Overview financeiro correto (`A7`):** corrigir `grossRevenueAoa` para filtrar `currency_code === "aoa"`, excluir cancelados/reembolsados e agregar corretamente (sem limitar aos últimos 12 pedidos). Isto é crucial porque o agente MCP vai reportar faturação real ao lojista!
- **Operações financeiras AppyPay (`A1`):** enquanto `capturePayment`, `refundPayment` e `cancelPayment` não chamarem a API real da AppyPay, as tools MCP financeiras correspondentes devem retornar erro explícito `NOT_SUPPORTED_BY_PROVIDER` em modo live (nunca simular sucesso!).
- **Concorrência de temas (`M7`):** adicionar verificação otimista de `published_revision` em `publishThemeStep` e `switchThemeStep` para evitar condições de corrida entre um lojista no painel Admin e o agente MCP.
- **Restrição de `SectionInstanceSchema.settings` (`M5`):** limitar tamanho/profundidade e rejeitar strings perigosas dentro de `settings` de cada secção antes de permitir escrita livre por IA.
- **Validação de hostname em `primary_domain` (`M14`) e `requestedVersion` em `marketplace/apply` (`M6`).**
- **Alinhamento de domínio para Angola (`B2`/`B3`):** nova migração/seed com região `ao`, moeda `aoa`, providers AppyPay e default `"ao"`, removendo o patch hardcoded para `slug: "capshop"`.
- **Consistência de notificações (`M3`):** `storeName` dinâmico por loja tenant e inclusão do evento `shipment.created`.
- **Estado de saúde honesto (`M2`/`PF-5`):** reportar `"redis"`/`"bullmq"` apenas quando `ready` e `REDIS_SUPPORTS_LUA === "true"`.
- **Workers BullMQ (`A4`):** implementar processadores reais ou remover enfileiramento ilusório enquanto não existirem workers.

---

## 5. Notas de Higiene que Afetam a Experiência do Agente MCP

- **Dualidade de namespaces (`/admin/myshop/*` vs `/admin/mystore/*`, `/store/myshop/*` vs `/store/mystore/*`):** o MCP **não** deve expor essa duplicidade. As ferramentas MCP consomem sempre os **workflows** oficiais e o modelo canónico `myshop_store`.
- **Fallback silencioso para `sandbox-store` no Admin (`B5`):** a nova aba **Autorizações MCP** no painel Admin **nunca** deve usar `sandbox-store` — se a API falhar, mostra erro explícito e não finge que uma loja foi revogada quando não foi!
- **Gestor de pacotes na raiz (`B8`):** padronizar `bun.lock` vs `pnpm-workspace.yaml` antes de instalar dependências no Plano 2 para evitar dois lockfiles dessincronizados.
