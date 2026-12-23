# Plano 2 — Roteiro de Execução Completo (Modo Max)

**Pré-requisito cumprido:** Plano 1 concluído (auditoria pente fino, arquitetura, contratos MCP, limitações do agente e especificação da aba Admin registados em `docs/mcp/`).  
**Objetivo:** Implementar de ponta a ponta o **servidor MCP remoto multi-loja seguro** no repositório, pronto para ligar **ChatGPT**, **Claude** e clientes MCP técnicos, fechando simultaneamente os bloqueadores P0 do backend.

---

## Visão das Fases de Execução

```text
Fase 1: Hardening P0        (segurança pré-requisito do backend)
   │
   ▼
Fase 2: Smoke Test & Módulo (Zod 4 / CJS-ESM + módulo mcp + migrations)
   │
   ▼
Fase 3: OAuth 2.1 + Gateway (RFC 9728/8414/8707 + PKCE + /mcp Streamable HTTP)
   │
   ▼
Fase 4: Tools, Resources    (registo modular + Policy Engine + 2-step + Audit)
   │
   ▼
Fase 5: Aba Admin + Consent (Autorizações MCP + ecrã OAuth + zero sandbox)
   │
   ▼
Fase 6: Testes & Qualidade  (unit + integração multi-tenant + lint + build)
```

---

## Fase 1 — Hardening P0 do Backend (Obrigatório Antes do MCP)

Fechar integralmente os 8 itens de [`auditoria-pente-fino-seguranca.md`](./auditoria-pente-fino-seguranca.md) §3:

- [ ] **P0-1 (`tenant-guard.ts`):** tornar middlewares de escopo (`products`, `carts`, `orders`, `search`) *fail-closed*; validar `sales_channel_ids` (plural); em `POST /store/carts/:id` bloquear/remover alterações de `sales_channel_id` e `metadata.myshop_*`; mover filtro de pedidos para query da BD (remover monkey-patch de `res.json`).
- [ ] **P0-2 (`security.ts`):** restringir `isOriginAllowed` e `isTrustedHost` em produção (sem wildcard `*.run.app`, `localhost` ou `127.0.0.1` em `NODE_ENV=production`).
- [ ] **P0-3 (`env.ts`):** validar `REVALIDATE_SECRET`, `MYSHOP_SSR_SECRET`, `MCP_TOKEN_PEPPER` e `MCP_OAUTH_SIGNING_KEY_PEM` em produção (rejeitar `"change-me"` / vazios).
- [ ] **P0-4 (`middlewares.ts`):** confirmar rota real de `@medusajs/medusa/auth-google` (`/auth/user/google`) e garantir `enforceAdminGoogleAllowlist` ativo.
- [ ] **P0-5 (`uploads/route.ts`):** bloquear `image/svg+xml`, falhar explicitamente em produção se B2/S3 falhar, validar `store_slug` e remover construção de URL baseada em `req.get("host")` não confiável.
- [ ] **P0-6 (`store/mystore/products/route.ts`):** adicionar `Vary` correto (ou `private` quando tenant vem via header) e escapar `%`/`_` no `$ilike`.
- [ ] **P0-7 (`middlewares.ts` / `security.ts`):** fazer bypass de `storeTenantContextMiddleware` em `/store/myshop/webhooks/*`, ajustar `resolveClientKey` ao proxy real e corrigir `enableReadyCheck` / health stats de Redis.
- [ ] **P0-8 (`appypay` + webhook):** remover fallback HMAC `"myshop-ref"` em modo live, desativar `allowSimulation: true` em produção no teste, timeouts (`AbortSignal.timeout`) nos `fetch` externos, idempotência persistida do webhook, suporte a `appypay-ref_appypay` + `merchantTransactionId` e não engolir erros com `200 OK`.
- [ ] **P1 rápidos que afetam diretamente o MCP:** `storeName` dinâmico nas notificações, check de concorrência otimista em `publishThemeStep`/`switchThemeStep`, restrição de `SectionInstanceSchema.settings`, validação de hostname em `primary_domain` e validação de `requestedVersion` em `marketplace/apply`.

---

## Fase 2 — Gate de Runtime e Novo Módulo `mcp`

1. **Smoke test ESM/CJS + Zod 4:**
   - Instalar pacotes mínimos necessários (`@modelcontextprotocol/server`, `@modelcontextprotocol/node`, `jose` — sem duplicar Zod) após confirmar gestor de pacotes único na raiz (`bun.lock` vs `pnpm-workspace.yaml`).
   - Testar importação e criação de `McpServer` + schema Zod `4.6.7` dentro do build real do Medusa (`medusa build`).
   - Se a Opção A (in-process) compilar e executar sem erros, avançar nela; caso contrário, ativar Opção B (serviço satélite `apps/mcp` ESM).
2. **Criar módulo `apps/backend/src/modules/mcp/`:**
   - Modelos MikroORM: `mcp_store_authorization`, `mcp_oauth_client`, `mcp_oauth_auth_code`, `mcp_client_grant`, `mcp_pending_action`, `mcp_audit_log`.
   - Serviço `McpModuleService` com helpers seguros (hash SHA-256/HMAC, revogação, lookup indexado, limpeza de códigos/ações expiradas).
   - Gerar e validar migrações (`medusa db:generate mcp`).
   - Registar módulo em `medusa-config.ts` e adicionar variáveis novas ao `.env.example`.

---

## Fase 3 — Servidor OAuth 2.1 + Gateway Streamable HTTP (`/mcp`)

- Endpoints de descoberta:
  - `GET /.well-known/oauth-protected-resource` (RFC 9728)
  - `GET /.well-known/oauth-authorization-server` (RFC 8414)
  - `GET /.well-known/jwks.json`
- Endpoints OAuth 2.1:
  - `GET /oauth/authorize` + `POST /oauth/authorize` (PKCE `S256` obrigatório, RFC 8707 `resource`, verificação de sessão Admin real, consentimento por loja)
  - `POST /oauth/token` (`authorization_code` e `refresh_token` com rotação e deteção de replay)
  - `POST /oauth/revoke`
  - `POST /oauth/register` (DCR opcional atrás de `MCP_ALLOW_DCR`, rate-limited)
  - Suporte a CIMD com proteção SSRF (bloqueio de IPs privados/loopback/metadata, timeout 3s, limite 32 KB).
- Gateway `POST /mcp` (Streamable HTTP stateless):
  - `401` com `WWW-Authenticate` apontando para `resource_metadata` (RFC 9728).
  - Validação JWT (`ES256`/`RS256` via `jose`) ou PAT (`HMAC-SHA256` com `timingSafeEqual`).
  - Consulta em tempo real de `revoked_at` e `mcp_store_authorization`.
  - Rate limit por `(actor_id, client_id, store_id)`.
  - Passagem correta de `req.body` já parseado ao adapter do transporte.
  - Garantir que rotas `/mcp`, `/.well-known/*` e `/oauth/*` **não** passam por `storeTenantContextMiddleware`.

---

## Fase 4 — Motor de Políticas, Aprovação Humana e Registo Modular de Tools/Resources/Prompts

- `PolicyEngine`: aplica as 3 camadas (`Verde` / `Amarelo` / `Vermelho`) conforme [`limitacoes-agente-ia.md`](./limitacoes-agente-ia.md) e as políticas por loja.
- `StoreContextResolver`: resolve loja ativa ou `store_slug`, valida isolamento de `sales_channel_id` e regista `switch_active_store`.
- `ApprovalService`: cria `mcp_pending_action` com `payload_hash` e TTL 10 min; executor admin idempotente com verificação de hash e expiração.
- `AuditLogger`: grava em `mcp_audit_log` de forma sanitizada (sem segredos/PII excessivo/base64) com `correlation_id`.
- Registar todos os domínios especificados em [`contratos-tools-resources-prompts.md`](./contratos-tools-resources-prompts.md):
  - Contexto & Lojas
  - Catálogo & Coleções
  - Inventário & Preços
  - Encomendas, Fulfillment & Clientes
  - Descontos & Promoções
  - Temas, Marketplace & Validação WCAG AA (sempre `publish_immediately: false` fora do fluxo de aprovação!)
  - Media (bloqueio de SVG + magic bytes + `<= 4 MB`) & Notificações (`storeName` dinâmico)
  - Resources `myshop://*` e Prompts guiados para lojistas angolanos.

---

## Fase 5 — Aba Admin "Autorizações MCP" e Ecrã de Consentimento OAuth

- Endpoints Admin (`/admin/mystore/mcp/*`) bloqueando estritamente tokens MCP (apenas sessão humana Admin).
- Página nativa em `apps/backend/src/admin/routes/settings/mcp-authorizations/page.tsx` com as 4 sub-abas especificadas em [`configuracao-autorizacoes-e-guia-ligacao.md`](./configuracao-autorizacoes-e-guia-ligacao.md):
  1. **Lojas Autorizadas** (Kill-Switch imediato + limites + domínios + copiar URL MCP)
  2. **Clientes e Chaves** (OAuth ativos + gerar/revogar PAT)
  3. **Aprovações Pendentes** (Aprovar e Executar / Rejeitar com contagem regressiva)
  4. **Auditoria** (filtros por loja, cliente, ferramenta e decisão)
- Ecrã de consentimento OAuth `/app/mcp/consent` integrado no design system Admin.
- Zero fallback para `sandbox-store`.

---

## Fase 6 — Testes, Segurança e Validação Final (*Definition of Done*)

Testes obrigatórios antes de declarar pronto:
- [x] **Unitários:** `PolicyEngine` (3 camadas), `StoreContextResolver`/validação de contexto, PKCE `S256`, sanitização de logs, validação de upload (bloqueio de SVG e magic bytes), validação de redirecionamentos e endereços privados em CIMD, `payload_hash` anti-adulteração em aprovações e guardrails de seções de tema (`bun test apps/backend/src/lib/mcp/__tests__/mcp-core.unit.spec.ts` — 12/12; `store-cleanup.unit.spec.ts` — 3/3).
- [ ] **Segurança & Isolamento Multi-Tenant (integração em PostgreSQL real):**
  - Token da Loja A tenta ler/editar/apagar produto, encomenda ou cliente da Loja B -> `CROSS_TENANT_FORBIDDEN`.
  - Lojista desliga Loja A na aba **Autorizações MCP** -> chamada seguinte com token ainda válido -> `STORE_MCP_DISABLED` imediato.
  - Agente tenta chamar `approve` ou usar PAT em `/admin/mystore/mcp/*` -> rejeitado (`403`).
  - Agente chama `delete_product`, `publish_theme` ou `switch_theme_draft` -> exclusão e publicação criam `pending_action` (não executam sozinhas).
  - Prompt injection em descrição de produto não contorna o Policy Engine.
- [ ] **Interoperabilidade MCP (ao vivo):** validar handshake `initialize`, `tools/list`, `tools/call`, `resources/read`, `prompts/get` e desafio `401 WWW-Authenticate` via cliente MCP oficial / MCP Inspector e ChatGPT/Claude.
- [ ] **Qualidade de código:** `medusa lint` passou com `0 errors` (`32 warnings`); pendente concluir `medusa build` e `medusa db:migrate` em PostgreSQL real.
- [x] **Atualização de documentação:** `docs/mcp/README.md` atualizado com o estado real pós-implementação e URLs reais (`/app/settings/mcp-authorizations` e `/app/mcp-consent`).

---

## Pronto para Modo Max

Quando ativares o **Modo Max** e pedires para executar o **Plano 2**, todo o trabalho de análise, segurança, arquitetura, contratos e UX já está fechado nesta pasta `docs/mcp/` — a execução pode arrancar diretamente da **Fase 1** sem desperdício de contexto.
