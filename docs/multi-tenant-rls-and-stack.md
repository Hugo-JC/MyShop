# MyShop — Guia Incremental: Tigris Storage, Vidstack, SSE e Stack Multi-Tenant

Este guia resume a ativação e manutenção das camadas atualizadas por cima do **Next.js 16 + Medusa v2.24.2 + PostgreSQL + Cloudflare**.

## 1. Armazenamento Único — Tigris Storage (Zero Egress)

O Backblaze B2 e o Amazon S3 foram removidos e substituídos pelo **Tigris Storage** (`https://t3.storage.dev`, região `auto`).

- **Bucket público (`TIGRIS_PUBLIC_BUCKET`)**: fotos de produtos, banners e logótipos. Configure um domínio personalizado (`TIGRIS_PUBLIC_URL`, ex.: `https://cdn.sua-plataforma.ao`). Na Cloudflare, o `CNAME` deve ficar em modo **DNS Only (nuvem cinzenta)** para o Tigris emitir o SSL.
- **Bucket privado (`TIGRIS_PRIVATE_BUCKET`)**: faturas PDF, produtos digitais e documentos restritos. Acesso via URLs pré-assinadas (`POST /admin/mystore/uploads/private-url`) ou Worker em `apps/media-proxy`.
- **Uploads rápidos na criação de produtos**: o painel comprime imagens em WebP em paralelo, pede URLs pré-assinadas em lote (`POST /admin/mystore/uploads/presign`) e envia o binário diretamente do navegador para o Tigris (com fallback local automático apenas em desenvolvimento quando as chaves Tigris ainda não estiverem definidas).

Variáveis necessárias em `.env`:
- `TIGRIS_ENDPOINT` (padrão `https://t3.storage.dev`)
- `TIGRIS_REGION` (`auto`)
- `TIGRIS_PUBLIC_BUCKET`
- `TIGRIS_PRIVATE_BUCKET`
- `TIGRIS_PUBLIC_URL` (opcional, domínio próprio)
- `TIGRIS_ACCESS_KEY_ID`
- `TIGRIS_SECRET_ACCESS_KEY`
- `TIGRIS_FORCE_PATH_STYLE` (`false` por padrão)

## 2. Pré-visualização de Vídeos Externos (Vidstack)

- Vídeos **não** são carregados para o bucket; apenas links `https://` externos são aceites.
- **Vidstack** (`@vidstack/react`, carregado sob demanda) reproduz **YouTube**, **Vimeo** e links diretos (`.mp4`, `.webm`, `.m3u8`, `.ogg`).
- **TikTok** e **Instagram** utilizam cartões seguros de pré-visualização / iframe com `sandbox` (sem scripts externos inseguros).
- Nota de manutenção: `@vidstack/react` encontra-se em manutenção de segurança até 2028; planeie futura migração para *Video.js 10* (`@videojs/react`) quando estiver estável para React 19.

## 3. Atualizações ao Vivo (SSE Leve)

- Endpoint autenticado por loja: `GET /admin/mystore/events?store_id=<id>`.
- Envia apenas eventos mínimos de invalidação (`product.*`, `inventory.updated`, `order.*`, `theme.published`, `price_list.updated`) — sem dados pessoais de clientes.
- Usa **Redis Pub/Sub** quando `REDIS_URL` e `REDIS_SUPPORTS_LUA=true` estão ativos, com fallback automático em memória.

## 4. Integrações Recomendadas (MedusaJS v2 e Ecossistema)

- **Core Medusa v2**: `@medusajs/medusa/file-s3` (apontado a Tigris), `@medusajs/caching` (Redis 7), `@medusajs/locking` (Redis), `@medusajs/analytics` (PostHog), `@medusajs/notification` (Resend/WhatsApp + Slack/Telegram opcional).
- **Ecossistema leve**: Meilisearch (pesquisa multi-loja por canal), Sentry (erros com limpeza de segredos), Trigger.dev (retries duráveis) e Cloudflare for SaaS (domínios próprios com SSL).

## 5. RLS PostgreSQL Opt-In e Stack Self-Hosted

- `docker-compose.stack.yml`: sobe Redis 7 (com Lua e `noeviction`), Meilisearch e PgBouncer ligados a `127.0.0.1`.
- `apps/backend/scripts/apply-tenant-rls.sql`: script idempotente opt-in para aplicar Row-Level Security quando cada transação definir `SET LOCAL app.current_store_id`.
