# MyShop — Guia Incremental: Tigris Storage (Bucket Privado), Vidstack, SSE e Stack Multi-Tenant

Este guia resume a ativação e manutenção das camadas atualizadas por cima do **Next.js 16 + Medusa v2.24.2 + PostgreSQL + Cloudflare**.

## 1. Armazenamento Único — Tigris Storage (Bucket Privado + Entrega Pública Segura)

O Backblaze B2 e o Amazon S3 foram removidos e substituídos pelo **Tigris Storage** (`https://t3.storage.dev`, região `auto`), com **bucket privado por padrão** (`TIGRIS_BUCKET_VISIBILITY=private`).

- **Separação rigorosa de pastas**:
  - **Catálogo público** (`products`, `brand`, `hero`, `editorial`, `themes`): armazenado no bucket privado, mas servido publicamente apenas como imagens (`WebP`, `JPEG`, `PNG`) com cache imutável.
  - **Ficheiros restritos** (`invoices`, `digital`, `documents`): **sempre bloqueados (`HTTP 403`)** nos proxies públicos — acessíveis apenas via links temporários autenticados (`POST /admin/mystore/uploads/private-url`).
- **Dois modos automáticos para servir imagens ao público**:
  1. **Proxy embutido do backend (zero setup extra)**: enquanto `TIGRIS_PUBLIC_URL` não estiver definido, o sistema gera automaticamente URLs `MEDUSA_BACKEND_URL/media/myshop/<storeId>/<pasta>/<ficheiro>` (ou `/media/myshop/...`). Funciona fora de `/store/*`, portanto `<img src="...">` carrega normalmente sem `x-publishable-api-key`.
  2. **Cloudflare Worker em domínio próprio (`apps/media-proxy`)**: quando publicar o Worker e definir `TIGRIS_PUBLIC_URL=https://media.sua-plataforma.ao`, as imagens passam a ser servidas com cache na borda da Cloudflare sem tocar no backend.
- **Upload rápido em WebP + fallback automático**:
  - O painel comprime imagens em WebP em paralelo, pede URLs pré-assinadas em lote (`POST /admin/mystore/uploads/presign`) e envia direto ao Tigris.
  - O cliente S3 usa `requestChecksumCalculation: "WHEN_REQUIRED"` e `responseChecksumValidation: "WHEN_REQUIRED"` (essencial no AWS SDK v3.729+ para evitar parâmetros `x-amz-checksum-crc32` que quebram presigned `PUT` no navegador/Tigris) e assina apenas `Content-Type`.
  - Se o `PUT` direto falhar (por exemplo, antes de configurar o CORS do bucket no Tigris), o painel faz **fallback automático** para `POST /admin/mystore/uploads` (upload server-side para o Tigris) para que nenhum envio falhe.

Variáveis em `.env`:
- `TIGRIS_ENDPOINT` (padrão `https://t3.storage.dev`)
- `TIGRIS_REGION` (`auto`)
- `TIGRIS_BUCKET` (ou `TIGRIS_PRIVATE_BUCKET`)
- `TIGRIS_BUCKET_VISIBILITY` (`private` por padrão)
- `TIGRIS_PUBLIC_URL` (opcional — URL do Worker `apps/media-proxy`)
- `TIGRIS_ACCESS_KEY_ID`
- `TIGRIS_SECRET_ACCESS_KEY`
- `TIGRIS_FORCE_PATH_STYLE` (`false` por padrão)

### CORS recomendado no bucket privado do Tigris (para upload direto pelo navegador)

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:9000",
      "https://admin.sua-plataforma.ao"
    ],
    "AllowedMethods": ["PUT", "HEAD", "GET"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

## 2. Pré-visualização de Vídeos Externos (Vidstack)

- Vídeos **não** são carregados para o bucket; apenas links `https://` externos são aceites.
- **Vidstack** (`@vidstack/react`, carregado sob demanda) reproduz **YouTube**, **Vimeo** e links diretos (`.mp4`, `.webm`, `.m3u8`, `.ogg`).
- **TikTok** e **Instagram** utilizam cartões seguros de pré-visualização / iframe com `sandbox`.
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
