# MyShop — Guia Incremental da Stack Multi-Tenant e RLS

Este guia documenta a ativação gradual das camadas adicionadas por cima do **Next.js 16 + Medusa v2.24.2 + PostgreSQL + Backblaze B2 + Cloudflare Worker**, sem alterar o core do Medusa nem quebrar o funcionamento atual em modo fallback.

## Fase 1 — Cache, Filas e Observabilidade

### Redis 7 (com suporte Lua)
- O backend Medusa (`event-bus-redis`, `workflow-engine-redis`, `locking-redis`) e o estado de filas BullMQ só são ativados quando **ambas** as variáveis estiverem configuradas:
  - `REDIS_URL`
  - `REDIS_SUPPORTS_LUA=true`
- **Atenção:** não use Redis REST/pay-per-command (como Upstash) para o polling contínuo do BullMQ do backend; use Redis 7 tradicional (por exemplo via `docker-compose.stack.yml` ou serviço gerido com suporte Lua). Reserve Upstash/Workers KV apenas para lookup rápido na edge e rate limiting leve.

### Sentry (sem dependências pesadas)
- O adaptador em `apps/backend/src/lib/observability.ts` envia eventos diretamente pela API HTTP Envelope quando `SENTRY_DSN` está definida (e faz no-op quando vazia).
- Credenciais, cabeçalhos `Authorization`, `Cookie`, tokens e segredos em URLs são removidos automaticamente antes do envio.
- Variáveis em `.env`:
  - `SENTRY_DSN`
  - `SENTRY_ENVIRONMENT`
  - `SENTRY_TRACES_SAMPLE_RATE`

## Fase 2 — Pesquisa Rápida e Jobs Duráveis

### Meilisearch (isolado por loja)
- Use `buildTenantSearchFilter({ salesChannelId, status, categoryIds })` em `apps/backend/src/lib/meilisearch-client.ts` para garantir que toda consulta respeite `sales_channel_ids = "<canal>"` sem risco de escape/injeção de filtro.
- Variáveis em `.env`:
  - `MEILISEARCH_HOST`
  - `MEILISEARCH_API_KEY`
  - `MEILISEARCH_PRODUCT_INDEX`
  - `MEILISEARCH_MASTER_KEY` (usada no `docker-compose.stack.yml`)

### Trigger.dev (jobs duráveis com fallback)
- O dispatcher `dispatchDurableJob()` em `apps/backend/src/lib/trigger-jobs.ts` aceita apenas tarefas autorizadas (`appypay-webhook-retry`, `whatsapp-order-notify`, `catalog-search-reconcile`, `domain-kv-sync`).
- Quando `TRIGGER_SECRET_KEY` não está definida ou a chamada falha, cai automaticamente no `enqueueBackgroundJob` (BullMQ/memória).
- O job `reconcile-catalog-cache-and-search.ts` já dispara `catalog-search-reconcile` com chave de idempotência sempre que listas de preço entram ou saem da janela.
- Variáveis em `.env`:
  - `TRIGGER_API_URL` (opcional; padrão `https://api.trigger.dev`)
  - `TRIGGER_SECRET_KEY`

## Fase 3 — Domínios Próprios, Stack Opcional e RLS

### Cloudflare for SaaS + Workers KV
- O helper `apps/backend/src/lib/cloudflare-saas.ts` valida estritamente hostnames (bloqueando esquemas, portas, caminhos, wildcards e IPs privados/loopback) antes de registar domínios personalizados ou sincronizar registos `host:<hostname>` no Workers KV.
- O arquivo `apps/media-proxy/wrangler.toml` não foi alterado para preservar o deploy atual do proxy de mídia. Para consultar o KV no Worker, adicione um binding separado num Worker de roteamento multi-tenant:

```toml
[[kv_namespaces]]
binding = "TENANT_DOMAINS"
id = "<seu-cloudflare-tenant-kv-namespace-id>"
```

- Variáveis em `.env`:
  - `CLOUDFLARE_ACCOUNT_ID`
  - `CLOUDFLARE_API_TOKEN`
  - `CLOUDFLARE_ZONE_ID`
  - `CLOUDFLARE_SAAS_FALLBACK_ORIGIN`
  - `CLOUDFLARE_TENANT_KV_NAMESPACE_ID`

### Stack self-hosted opcional (`docker-compose.stack.yml`)
- Sobe **Redis 7** (com Lua e `noeviction`), **Meilisearch** e **PgBouncer** (`POOL_MODE=transaction`) ligados apenas a `127.0.0.1` e lendo credenciais do ambiente:

```bash
docker compose -f docker-compose.stack.yml up -d
```

- Defina `REDIS_PASSWORD`, `MEILISEARCH_MASTER_KEY` e `DATABASE_URL` no ambiente antes de executar.

### PostgreSQL Row-Level Security (RLS) opt-in
- O script `apps/backend/scripts/apply-tenant-rls.sql` é **idempotente e opt-in** (não roda automaticamente nas migrações MikroORM).
- Antes de aplicá-lo em produção, teste em staging e garanta que cada transação da aplicação defina:

```sql
SET LOCAL app.current_store_id = '<id_da_loja>';
```

- Para rotinas administrativas, seeds e migrações, use:

```sql
SET LOCAL app.rls_bypass = 'on';
```

- Aplicação manual quando estiver pronto:

```bash
psql "$DATABASE_URL" -f apps/backend/scripts/apply-tenant-rls.sql
```
