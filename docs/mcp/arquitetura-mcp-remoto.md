# Arquitetura Técnica — Servidor MCP Remoto Multi-Loja

**Data:** 2026-12-21  
**Protocolo alvo:** Model Context Protocol (MCP) — revisão moderna com **Streamable HTTP (stateless)** + **OAuth 2.1 Authorization Spec**  
**Público-alvo:** ChatGPT (Custom Connectors / Apps), Claude (Custom Connectors), Cursor / clientes MCP técnicos.

---

## 1. Visão Geral da Arquitetura

O servidor MCP funciona como um **Resource Server protegido** acoplado ao backend Medusa, com um **Authorization Server OAuth 2.1 integrado** (reutilizando a autenticação Admin já existente — email/password e Google — sem criar passwords paralelas para o lojista) e suporte secundário a **chaves Bearer opacas revogáveis**.

```text
┌──────────────────────────────────────────────────────────────────────┐
│                      CLIENTES REMOTOS DE IA                          │
│      ChatGPT Connectors     │     Claude Connectors     │  CLI/IDE   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ HTTPS · POST /mcp (Streamable HTTP)
                                   │ Authorization: Bearer <JWT | pat>
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│              CAMADA DE DESCOBERTA & AUTENTICAÇÃO (HTTP)              │
│  ┌────────────────────────────────┐ ┌──────────────────────────────┐ │
│  │ /.well-known/                  │ │ /oauth/authorize (PKCE S256) │ │
│  │   oauth-protected-resource     │ │ /oauth/token (aud=RFC 8707)  │ │
│  │   oauth-authorization-server   │ │ /oauth/register (DCR opc.)   │ │
│  │   jwks.json                    │ │ /oauth/revoke                │ │
│  └────────────────────────────────┘ └──────────────────────────────┘ │
└──────────────────────────────────┬───────────────────────────────────┘
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    GATEWAY MCP (EXPRESS / MEDUSA)                    │
│  1. Validação Bearer (JWT RS256/ES256 ou PAT hash SHA-256)           │
│  2. Validação iss, aud (RFC 8707), exp, revogação em tempo real      │
│  3. Resolução do lojista (user_id) + cliente (client_id)             │
│  4. Rate limit por (actor_id, client_id, store_id)                   │
│  5. Instanciação stateless do McpServer para este pedido             │
└──────────────────────────────────┬───────────────────────────────────┘
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     CAMADA DE POLÍTICA & EXECUÇÃO                    │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ Store Access Guard (consulta em tempo real mcp_store_auth)     │  │
│  │ Policy Engine (Allow / Require Approval / Hard Block)          │  │
│  │ Approval Queue (2-step human confirmation, TTL 10 min)         │  │
│  │ Audit Logger (append-only, argumentos sanitizados)             │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                  │                                   │
│  ┌──────────┬──────────┬─────────┴─┬──────────┬──────────┬────────┐  │
│  │ Context  │ Catalog  │ Inventory │ Orders & │ Themes & │ Media  │  │
│  │ & Stores │ & Prices │ & Pricing │ Discounts│ Studio   │ & Ops  │  │
│  └──────────┴──────────┴───────────┴──────────┴──────────┴────────┘  │
└──────────────────────────────────┬───────────────────────────────────┘
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│             DOMÍNIO MEDUSA 2.24.2 & MÓDULOS EXISTENTES               │
│   Core Flows · myshop · wishlist · appypay · whatsapp · resend       │
│        PostgreSQL (fonte de verdade) · Redis (cache/RL) · B2/S3      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 2. Transporte Moderno: Streamable HTTP (Stateless)

- **Endpoint único:** `POST /mcp` (com resposta `application/json` ou `text/event-stream` conforme o payload JSON-RPC, e `405` ou `GET` controlado para clientes legados).
- **Sem sessões em memória (`stateless`):** cada pedido HTTP constrói uma instância leve de `McpServer` ligada ao `req.scope` do Medusa e ao contexto autenticado (`actor`, `client`, `allowed_store_ids`, `active_store_id`, `scopes`).
- **Porquê *stateless*:**
  - Escala horizontalmente em Cloud Run sem *sticky sessions*.
  - Resistente a restarts de container (nenhuma perda de `Mcp-Session-Id`).
  - Zero fugas de memória por mapas globais `transports[sessionId]`.
- **Headers padrão em erros de auth:** qualquer pedido a `/mcp` sem token válido devolve `401 Unauthorized` com:
  ```http
  WWW-Authenticate: Bearer realm="myshop-mcp",
    resource_metadata="https://<BACKEND_PUBLIC_URL>/.well-known/oauth-protected-resource",
    scope="<escopos MCP suportados pelo servidor>"
  ```
  O desafio inicial anuncia os escopos suportados para que clientes OAuth compatíveis os solicitem no consentimento. O lojista continua a aprovar explicitamente o acesso no browser; uma autorização existente nunca recebe escopos novos automaticamente.
- **Contexto de loja ativa sem sessão em memória:** o contexto da loja ativa é **persistido por `(grant_id / token_id)` na base de dados** (`active_store_id`) — ou sobreposto explicitamente pelo parâmetro opcional `store_slug` em qualquer ferramenta. Assim, mesmo com transporte *stateless*, quando o lojista diz *"muda para a loja CapShop"*, a chamada `switch_active_store("capshop")` grava a nova loja ativa no registo do grant/token, e todas as chamadas seguintes no mesmo chat continuam automaticamente nessa loja!

---

## 3. Decisão de Runtime e Pacotes SDK

| Opção | Vantagem | Risco | Decisão |
| --- | --- | --- | --- |
| **A. Embutido no Medusa (`apps/backend`)** com `@modelcontextprotocol/server` + `@modelcontextprotocol/node` | Acesso direto a `req.scope` (workflows, `query.graph`, serviços `myshop`), zero salto de rede, um único deploy na porta 3000. | Medusa compila em CommonJS (`Node16`). Necessário testar carregamento ESM de `@modelcontextprotocol/*` + Zod 4.6.7. | **Preferencial (validar no Day 1 do Plano 2).** |
| **B. Serviço satélite ESM (`apps/mcp`)** | Zero fricção ESM/CJS e Express 5 nativo. | Exige chamada HTTP interna para o backend, mais uma variável/serviço de deploy e maior latência. | **Plano B** caso o smoke test da Opção A encontre incompatibilidade de bundler/loader no `medusa build`. |

**Pacotes alvo (sem instalar ainda no Plano 1):**
- `@modelcontextprotocol/server` (v2 split package, suporte nativo a Zod 4 / Standard Schema).
- `@modelcontextprotocol/node` (adapter HTTP Node).
- `jose` (assinatura e verificação JWT RS256/ES256 + geração de JWKS padrão, zero criptografia manual).
- Reutilização de `zod` já instalado (`4.6.7`) — **nunca** instalar uma segunda versão de Zod.

> **Atenção ao body parser:** o Medusa já faz parse de JSON em rotas HTTP. Na rota `/mcp`, garantir que `req.body` pré-parseado é passado corretamente ao handler do transporte (sem tentar ler a stream já consumida).

---

## 4. Autenticação Híbrida (OAuth 2.1 + Chaves Bearer Opacas)

### 4.1 Fluxo Principal — OAuth 2.1 (ChatGPT & Claude)

1. **Descoberta RFC 9728 (`GET /.well-known/oauth-protected-resource`):**
   ```json
   {
     "resource": "https://<BACKEND_PUBLIC_URL>/mcp",
     "authorization_servers": ["https://<BACKEND_PUBLIC_URL>"],
     "bearer_methods_supported": ["header"],
     "scopes_supported": [
       "mcp:read",
       "stores:read",
       "stores:write",
       "catalog:read",
       "catalog:write",
       "inventory:write",
       "orders:read",
       "orders:write",
       "customers:read",
       "discounts:write",
       "themes:read",
       "themes:draft",
       "themes:publish",
       "media:write",
       "finance:approve",
       "notifications:send"
     ]
   }
   ```
2. **Metadados do Authorization Server RFC 8414 (`GET /.well-known/oauth-authorization-server`):**
   - Publica `issuer`, `authorization_endpoint`, `token_endpoint`, `revocation_endpoint`, `jwks_uri`, `registration_endpoint` (DCR opcional e rate-limited), `code_challenge_methods_supported: ["S256"]`, `grant_types_supported: ["authorization_code", "refresh_token"]`, `response_types_supported: ["code"]`, `client_id_metadata_document_supported: true`.
3. **Identificação do Cliente:**
   - **CIMD (Client ID Metadata Documents):** prioridade para `client_id` HTTPS válido (com proteção **SSRF**: bloquear IPs privados/loopback/metadata `169.254.169.254`, timeout de 3s, limite de 32 KB e cache curta).
   - **DCR (RFC 7591):** opcional e com rate limit rígido + allowlist de esquemas de `redirect_uri` (`https:` ou `http://localhost` / loopback para CLIs).
   - **Clientes pré-registados:** suporte opcional via tabela `mcp_oauth_client` para OpenAI/Anthropic se necessário.
4. **Consentimento no Browser (`GET /oauth/authorize` + página Admin de consentimento):**
   - Requer sessão Admin válida (utilizador já autenticado via email/password ou Google — com allowlist corrigida no P0-4).
   - Mostra explicitamente: nome do cliente IA, domínio do callback, escopos pedidos, lista de lojas elegíveis (checkboxes, apenas as já ativas na aba **Autorizações MCP**), e aviso sobre ações que exigem confirmação humana.
   - Impõe **PKCE `S256` obrigatório** e `state` + validação estrita de `resource` (RFC 8707).
   - Emite `authorization_code` opaco de uso único com TTL de **60 segundos** (armazenado com hash `SHA-256`).
5. **Troca de Token (`POST /oauth/token`):**
   - Valida `code_verifier` (PKCE `S256`), `redirect_uri` exato, `client_id` e `resource`.
   - Emite:
     - **Access Token JWT (ES256/RS256):** TTL curto de **15 minutos**, claims `iss`, `sub` (`user_id`), `aud` (`https://<BACKEND_PUBLIC_URL>/mcp`), `client_id`, `grant_id`, `scope`, `jti`, `iat`, `exp`.
     - **Refresh Token opaco (rotação obrigatória):** TTL de **30 dias**, armazenado com hash `SHA-256` e deteção de reutilização (*replay* invalida toda a família do grant).
6. **Verificação em Tempo Real no Gateway:**
   - Mesmo com JWT válido por 15 min, o gateway consulta `mcp_client_grant.revoked_at` (com cache local curtíssimo de **no máximo 5s** ou consulta direta por PK indexada no PostgreSQL) **e** `mcp_store_authorization.enabled`.
   - Resultado: **remover uma loja na aba Autorizações MCP ou revogar um cliente corta o acesso em segundos**, sem esperar o JWT expirar.

### 4.2 Fluxo Secundário — Chaves Bearer Opacas (PAT / Automações)

- Formato com prefixo identificável: `msmcp_live_<32 bytes base64url>` (facilita revogação e *secret scanning*).
- Exibida **uma única vez** na criação no painel Admin; na base de dados guarda-se apenas `token_hash = HMAC-SHA256(MCP_TOKEN_PEPPER, token)` e `token_prefix` (primeiros 10 chars para exibição).
- Associada a: `owner_user_id`, `label`, `allowed_store_mode` (`"selected"` | `"all_authorized"`), `allowed_store_ids`, `active_store_id`, `scopes`, `expires_at` (obrigatório: 30, 90 ou 365 dias), `last_used_at`, `revoked_at`.
- **Nunca** permite aceder a uma loja cujo interruptor na aba **Autorizações MCP** esteja desligado.

---

## 5. Modelo de Dados (Novo Módulo Custom `mcp` em `apps/backend/src/modules/mcp`)

Todas as tabelas seguem o padrão Medusa (PK `text`, `created_at`, `updated_at`, `deleted_at` e índices parciais `WHERE deleted_at IS NULL`):

| Tabela | Responsabilidade | Campos Chave & Índices |
| --- | --- | --- |
| `mcp_store_authorization` | Interruptor mestre (**Kill-Switch**) e políticas por loja. | `id`, `store_id` (unique parcial -> `myshop_store.id`), `enabled` (`boolean`), `access_mode` (`full` \| `read_only` \| `disabled`), `allowed_domains` (`jsonb`: catalog, inventory, orders, customers, discounts, themes, media, notifications, finance), `max_bulk_items` (default `25`), `max_discount_percent_auto` (default `20`), `require_approval_for_publish` (`boolean`, default `true`), `require_approval_for_delete` (`boolean`, default `true`), `require_approval_for_finance` (`boolean`, default `true`), `updated_by`. |
| `mcp_oauth_client` | Cache/registo de clientes OAuth (CIMD, DCR ou pré-registados). | `id`, `client_id` (unique), `registration_type` (`cimd` \| `dcr` \| `static`), `client_name`, `redirect_uris` (`jsonb`), `logo_uri`, `client_uri`, `metadata_fetched_at`, `is_blocked`. |
| `mcp_oauth_auth_code` | Códigos de autorização PKCE de uso único (TTL 60s). | `id`, `code_hash` (unique), `client_id`, `user_id`, `redirect_uri`, `code_challenge`, `resource`, `scopes` (`jsonb`), `allowed_store_ids` (`jsonb`), `expires_at`, `consumed_at`. |
| `mcp_client_grant` | Sessão/autorização ativa (OAuth ou PAT) e **loja ativa atual**. | `id`, `grant_type` (`oauth` \| `pat`), `owner_user_id`, `client_id`, `label`, `token_prefix`, `token_hash` (nullable p/ OAuth, unique p/ PAT), `refresh_token_hash` (unique parcial), `refresh_family_id`, `scopes` (`jsonb`), `allowed_store_mode` (`all_authorized` \| `selected`), `allowed_store_ids` (`jsonb`), `active_store_id`, `expires_at`, `last_used_at`, `revoked_at`, `revoked_by`, `revoke_reason`. |
| `mcp_pending_action` | Fila durável de **confirmação humana em 2 passos**. | `id`, `grant_id`, `store_id`, `requested_by_user_id`, `client_id`, `tool_name`, `risk_category` (`delete` \| `finance` \| `theme_publish` \| `discount_high` \| `bulk_mutation`), `impact_summary` (`text`), `payload_json` (`jsonb`), `payload_hash` (`text`), `confirmation_code_hash` (`text`), `status` (`pending` \| `approved` \| `executed` \| `rejected` \| `expired` \| `failed`), `expires_at` (TTL 10 min), `decided_by_user_id`, `decided_at`, `execution_result_json` (`jsonb`). |
| `mcp_audit_log` | Trilha de auditoria append-only de todas as chamadas MCP. | `id`, `correlation_id`, `grant_id`, `owner_user_id`, `client_id`, `store_id`, `store_slug`, `tool_name`, `action_kind` (`read` \| `write` \| `approval_request` \| `approval_exec` \| `context_switch`), `decision` (`allowed` \| `pending_approval` \| `blocked_policy` \| `blocked_store_revoked` \| `blocked_scope` \| `rate_limited` \| `error`), `sanitized_args` (`jsonb`), `result_summary` (`text`), `duration_ms`, `ip_hash`. |

---

## 6. Mecanismo de Confirmação Humana (2 Passos Anti-Bypass)

Para garantir que um agente de IA **não consegue auto-aprovar** uma ação sensível:

1. **Passo 1 — Proposta:** Quando o agente chama uma ferramenta sensível (ex.: `delete_product`, `publish_theme`, `refund_order`, `switch_theme(publish_immediately: true)`), o **Policy Engine** intercetando a chamada:
   - Valida o payload completo com Zod e confirma que o recurso pertence à loja ativa.
   - Gera `mcp_pending_action` com `status: "pending"`, `payload_hash` e validade de **10 minutos**.
   - **NÃO** devolve nenhum código secreto de aprovação ao agente.
   - Devolve ao agente: `action_id`, `status: "pending_human_approval"`, `impact_summary` legível em português e a instrução clara de que o lojista deve aprovar no painel Admin (**Autorizações MCP -> Aprovações Pendentes**) ou via link direto autenticado.
2. **Passo 2 — Aprovação Exclusiva por Humano Autenticado:**
   - No painel Admin (sessão humana real — **não** acessível por tokens MCP!), o lojista vê o resumo exato (loja, item, valores em AOA, diff de tema) e clica em **Aprovar e Executar** ou **Rejeitar**.
   - O endpoint Admin verifica `status === "pending"`, não expirado, integridade de `payload_hash`, que a loja ainda está autorizada no MCP (ou permitida para o Admin), executa o workflow oficial dentro de um lock lógico idempotente (`status: "executed"`) e grava no `mcp_audit_log`.
   - O agente pode consultar o desfecho com `get_pending_action_status(action_id)` para confirmar ao lojista no chat que ficou concluído!

> **Porquê esta abordagem em vez de pedir "sim" no próprio chat?**  
> Um *prompt injection* escondido numa descrição de produto ou mensagem de cliente poderia enganar o modelo e fazê-lo responder "sim, aprovado" à sua própria chamada. Exigir o clique de aprovação numa sessão Admin autenticada (sem expor nenhuma ferramenta MCP capaz de aprovar) garante **confirmação humana real e matematicamente inviolável**.

---

## 7. Escopo Dinâmico Multi-Loja e Resolução de Contexto

Cada chamada passa por `resolveMcpStoreContext(grant, requestedStoreSlug?)`:

1. Determina `targetSlug` pela ordem: argumento explícito `store_slug` (se passado) -> `grant.active_store_id` -> única loja autorizada (se houver apenas uma).
2. Se não houver loja ativa nem `store_slug`, devolve erro estruturado `STORE_CONTEXT_REQUIRED` com a lista de lojas que o lojista pode escolher.
3. Verifica **em tempo real**:
   - `myshop_store` existe e não está apagada.
   - `mcp_store_authorization` existe para `store_id` com `enabled === true` e `access_mode !== "disabled"`.
   - Se `grant.allowed_store_mode === "selected"`, confirma que `store_id` está em `grant.allowed_store_ids`.
   - Se a operação for escrita, confirma `access_mode === "full"` e o domínio está em `allowed_domains`.
   - Confirma que a loja tem `sales_channel_id` válido e isolado (reaproveitando `verifySalesChannelIsolation`).
4. Injeta `myshop_store_id`, `sales_channel_id`, `slug`, `default_country_code` e `currency_code` no handler da ferramenta. **Nenhum ID de canal ou loja vindo de campos arbitrários de body/metadata é confiado sem bater com o contexto resolvido.**

---

## 8. Observabilidade, Idempotência e Resiliência

- **Correlation ID:** cada invocação gera `mcp_req_<uuid>` devolvido na resposta e gravado em `mcp_audit_log`.
- **Idempotência opcional em escritas:** ferramentas de criação aceitam `idempotency_key` (cache de resultado por 5 min em Redis/BD) para evitar produtos duplicados caso o cliente MCP repita o pedido após timeout de rede.
- **Sanitização automática de logs:** `sanitized_args` remove/mascara `authorization`, `token`, `secret`, `password`, `email`, `phone`, `content_base64` e trunca payloads longos antes de gravar no PostgreSQL.
- **Isolamento de falhas:** erros de workflows Medusa são mapeados para mensagens estruturadas (`isError: true`) com `code`, `message` (pt-PT/pt-AO), `hint` e `correlation_id`, nunca expondo stack traces ou variáveis de ambiente.
- **Variáveis de ambiente novas (documentadas em `.env.example` no Plano 2):**
  - `MCP_ENABLED` (`"true"` \| `"false"`)
  - `MCP_PUBLIC_URL` (ex.: `https://api.suaplataforma.ao/mcp`)
  - `MCP_OAUTH_ISSUER` (URL base do backend)
  - `MCP_OAUTH_SIGNING_KEY_PEM` (chave privada ES256/RS256 em produção — gerada/injetada via secret manager)
  - `MCP_TOKEN_PEPPER` (obrigatório em produção, rejeita `"change-me"`)
  - `MCP_ALLOW_DCR` (`"false"` por defeito ou `"true"` com rate limit)
  - `MCP_APPROVAL_TTL_SECONDS` (default `600`)
