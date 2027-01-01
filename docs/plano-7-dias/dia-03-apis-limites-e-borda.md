# Dia 03 — Bordas HTTP, Origem, Rate Limiting e Tempo Real (SSE)

## Objetivo do Dia

Reforçar a borda HTTP das APIs, eliminar o risco de bloqueio sem expiração no rate limiting em Redis, endurecer a verificação de origem em mutações com cookies e tornar mais estável a ponte Redis do canal de eventos em tempo real (SSE).

## O Que Foi Feito

### 1. Rate limiting atómico no Redis (`SEC-04`)
- **Ficheiro:** `apps/backend/src/lib/security.ts`
- Substituída a atualização separada de expiração (`pexpire` em segundo plano) por um pipeline atómico no Redis: `SET key "0" PX windowMs NX`, seguido de `INCR` e `PTTL`.
- Chaves antigas que eventualmente estejam sem prazo (`ttl === -1`) passam a ser curadas com `await redis.pexpire(...)` antes de devolver o resultado.

### 2. Proteção de origem e saneamento de IP (`SEC-08`)
- **Ficheiro:** `apps/backend/src/lib/security.ts`
- `resolveSafeClientIp` agora valida o formato (`sanitizeIpCandidate`) e limita o comprimento a 64 caracteres antes de usar o endereço em chaves de limite ou auditoria.
- `originGuardMiddleware` agora trata `Origin` como array, bloqueia `Sec-Fetch-Site: cross-site` em métodos mutantes e valida o `Referer` quando `Origin` não está presente em mutações autenticadas por cookie (sem cabeçalho `Authorization` e fora do canal SSR confiável).

### 3. Cabeçalhos de segurança estritos para APIs JSON (`SEC-09`)
- **Ficheiros:** `apps/backend/src/lib/security.ts` e `apps/backend/src/api/middlewares.ts`
- Criados `apiHelmetMiddleware` (com `frameguard: { action: "deny" }`) e `apiSecurityHeadersMiddleware`, que aplicam:
  - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Permissions-Policy` restritiva
- Aplicado às rotas JSON (`/.well-known/*`, `/oauth/register`, `/oauth/token`, `/oauth/revoke`, `/mcp`, `/store/*`, `/admin/*`, `/auth/*` e `/auth/myshop/register`). Rotas `/media/*` e `/oauth/*` (GET authorize) mantêm `securityHeadersMiddleware`.
- **Ressalva operacional:** os limites de conexões SSE permanecem em memória por instância; ao escalar para múltiplos nós em produção, será necessário coordenar esse limite num repositório partilhado.

### 4. Estabilidade da ponte Redis e encerramento limpo de SSE
- **Ficheiros:** `apps/backend/src/lib/realtime-events.ts` e `apps/backend/src/api/admin/mystore/events/route.ts`
- Adicionado período de espera (`REDIS_BRIDGE_RETRY_COOLDOWN_MS = 15_000`) e limpeza de `subClient` com `disconnect()` quando `psubscribe` falha, evitando tentativas repetidas agressivas em caso de queda do Redis.
- A rota SSE valida `storeId.length <= 128` e verifica `cleaned || res.writableEnded || res.destroyed` antes de escrever eventos ou heartbeats.

### 5. Consistência de cache e testes
- **Ficheiros:** `apps/storefront/src/lib/proxy-cache.ts`, `apps/backend/src/lib/__tests__/query-optimization.unit.spec.ts`, `apps/backend/src/lib/__tests__/security-and-guardrails.unit.spec.ts` e `apps/storefront/src/lib/__tests__/store-resilience.test.ts`
- `getCachedTenantCheck` omite `defaultCountryCode` e `etag` quando `undefined`, evitando chaves extras nas comparações.
- Atualizado o prefixo esperado de chave de catálogo em `query-optimization.unit.spec.ts` para `ms:v1:catalog:v3:global:sc_1:reg_eu:eur:`.
- Adicionados 3 novos testes em `security-and-guardrails.unit.spec.ts` cobrindo saneamento de IP, bloqueio de origem/Sec-Fetch-Site/Referer e cabeçalhos estritos de API JSON.
- `store-resilience.test.ts` passou a importar `STORE_LOOKUP_TTL_OK_MS` (`30_000ms`) em vez de usar `15_000ms` fixo.

## Resultados Reais Verificados

- **Testes unitários direcionados (6 ficheiros):** **34 pass, 0 fail** (`84 expect()`, `1.63s`):
  - `apps/backend/src/lib/__tests__/hardening-core.test.ts` — 8/8
  - `apps/backend/src/lib/__tests__/security-and-guardrails.unit.spec.ts` — 9/9
  - `apps/backend/src/lib/__tests__/realtime-and-video.unit.spec.ts` — 4/4
  - `apps/backend/src/lib/__tests__/query-optimization.unit.spec.ts` — 7/7
  - `apps/storefront/src/lib/__tests__/proxy-cache.test.ts` — 3/3
  - `apps/storefront/src/lib/__tests__/store-resilience.test.ts` — 3/3
- **Empacotamento rápido (`bun build --target=node --packages=external`):**
  - `apps/backend/src/api/middlewares.ts` — 35 módulos (`32ms`)
  - `apps/backend/src/api/admin/mystore/events/route.ts` — 13 módulos (`24ms`)
  - Estado: **aprovado (`DAY3_BUILD_OK`)**.

## Pendências e Notas Honestas

- **Verificação de tipos e lint completos:** `tsc --noEmit` no backend e `eslint` completo no storefront continuam a exceder o tempo limite neste contentor e devem ser executados localmente ou em CI antes do Dia 7.
- **Nota sobre o diário do Dia 2:** o ficheiro `docs/plano-7-dias/dia-02-auth-e-isolamento.md` foi removido externamente do repositório antes do início do Dia 3; os resultados do Dia 2 continuam refletidos no painel e em `docs/seguranca/README.md`.
- **Testes em lote (`SEC-11`):** `hardening-core.test.ts` e `query-optimization.unit.spec.ts` passaram integralmente neste lote, reforçando que a falha isolada do Dia 1 veio de estado partilhado entre ficheiros na corrida total.

## Passagem para o Dia 4

Próximo foco: **Assinaturas, uploads, validação de vídeo (`SEC-05`), Tigris (`SEC-10`), media-proxy e MCP**.
