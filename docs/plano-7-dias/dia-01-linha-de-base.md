# Dia 01 — Linha de Base, Auditoria Inicial e Arquitetura de Docs

**Data:** `2027-01-01`  
**Estado:** **Concluído** (com ressalva documentada de `tsc --noEmit` e `eslint .` completos neste contentor)  
**Próximo nível:** Dia 02 — Autenticação, Registo de Lojistas e Isolamento Multi-Loja

---

## 1. Objetivo do Dia 1

Estabelecer uma linha de base honesta e verificável antes de alterar regras de segurança ou fluxos críticos: medir testes reais, auditar dependências, mapear falhas concretas no backend, organizar a pasta `docs/` por domínio e publicar o documento de estado atual.

---

## 2. O Que Foi Feito Hoje

- **Pasta `docs/` reorganizada por domínio:**
  - Criado índice central [`../README.md`](../README.md).
  - Criada estrutura `arquitetura/`, `plano-7-dias/`, `seguranca/`, `operacao/` e `arquivo/`.
  - Preservadas intactas as pastas existentes `mcp/`, `design/` e `backup/`.
  - Arquivados 3 documentos antigos em `docs/arquivo/` e atualizados links no `README.md` raiz e em `docs/mcp/`.
- **Documento vivo de estado criado:** [`../arquitetura/arquitetura-e-estado-atual.md`](../arquitetura/arquitetura-e-estado-atual.md).
- **Falha de teste unitário investigada e corrigida:**
  - `apps/backend/src/lib/__tests__/tigris-storage-config.test.ts` (linha 49) falhava porque esperava `/media` sem `MEDUSA_BACKEND_URL`, mas o código passou a usar `http://localhost:9000/media` fora de produção para facilitar pré-visualização local.
  - O teste foi atualizado para validar explicitamente **ambos os contratos**: desenvolvimento (`http://localhost:9000/media`) e produção (`/media` quando `NODE_ENV=production`).
- **Configuração de lint do storefront verificada:** `apps/storefront/eslint.config.mjs` já contém `settings: { react: { version: "19" } }`.
- **Varredura de `.env.example` concluída:** identificadas variáveis legadas ainda listadas (`NEXT_PUBLIC_ADYEN_*`, `NEXT_PUBLIC_STRIPE_KEY`, `MEDUSA_CLOUD_S3_*`) enquanto o checkout ativo é WhatsApp e o armazenamento único é Tigris.

---

## 3. Resultados Reais das Verificações

### Testes Unitários (`bun test`)
- **Bateria completa (39 ficheiros):** `195` testes — **`190` passaram, `5` falharam** (`4,87s`).
- **Lote focado (12 ficheiros incluindo Tigris após correção):** **`58/58` passaram** (`2,38s`).
- **Execução isolada de `hardening-core.test.ts`:** **`8/8` passaram** (`1,51s`), provando que a falha no lote vem de estado partilhado entre ficheiros de teste.
- **Execução isolada de `realtime-and-video.unit.spec.ts`:** **`4/4` passaram** (`1,87s`).

### Falhas Reais Remanescentes (5)
1. `apps/backend/src/lib/__tests__/media-validation.unit.spec.ts:163` — `validateExternalVideoUrl("https://evil.example.com/video.mp4")` devolveu `true` em vez de `false` → **Dia 04**.
2. `apps/backend/src/lib/__tests__/query-optimization.unit.spec.ts:65` — chave de cache gerada não começa mais com `mystore:catalog:v3:sc_1:reg_eu:eur:` → **Dia 03 / Dia 05**.
3. `apps/backend/src/lib/__tests__/query-optimization.unit.spec.ts:151` — `getCachedJson("test:key:1")` devolveu `null` em vez de `{ ok: true }` → **Dia 03 / Dia 05**.
4. `apps/backend/src/lib/__tests__/hardening-core.test.ts:116` — falha apenas na corrida conjunta por vazamento de estado entre testes → **Dia 05 / Dia 06**.
5. `apps/storefront/src/lib/__tests__/store-resilience.test.ts:26` — `getCachedTenantCheck` devolve `{ exists: true, defaultCountryCode: "ao", etag: undefined }` em vez de omitir `etag` → **Dia 03 / Dia 06**.

### Auditoria de Dependências (`bun audit`)
- **Total:** **47 vulnerabilidades** (`2` críticas, `22` altas, `23` moderadas).
- **Críticas (2):** `next@16.3.8` (`>=16.0.0 <=16.4.0`):
  - `GHSA-2464-fhr4-w9xw` — execução remota sem autenticação na otimização de imagens com SVG.
  - `GHSA-673q-mjm6-r5xr` — execução remota sem autenticação em funções `use cache` com arrays tipados.
- **Altas (destaque):** `tar@7.5.24` (dependência transitiva em `@medusajs/bundler > @vercel/nft > @mapbox/node-pre-gyp`).
- **Moderadas (destaque):** `semver` (versões antigas transitivas) e demais avisos de `next@16.3.8`.
- **Ação agendada:** Atualizar `next` com segurança e rever `tar`/dependências no **Dia 06** (sem quebrar o monorepo antes de estabilizar backend e testes).

### Verificações Bloqueadas Neste Contentor
- `apps/backend/node_modules/.bin/tsc --noEmit` excedeu o tempo limite (15 min) ao avaliar o grafo completo Medusa + TypeScript 6.0.3.
- `bun run --cwd apps/storefront lint` excedeu o tempo limite ao executar `eslint .` sobre todo o storefront.
- **Mitigação para os próximos dias:** Evitar correr `tsc`/`eslint` inteiros em paralelo ou sem isolamento dentro deste contentor; validar tipagem/lint/build no pipeline local/CI com Node 22+ e mais memória, e aqui usar `bun test` focado e inspeções diretas rápidas.

---

## 4. Achados Priorizados para os Dias 2 a 6

Todos os achados detalhados e respetiva prioridade estão consolidados em [`../seguranca/README.md`](../seguranca/README.md). Resumo dos focos imediatos:

- **Dia 02 (Auth & Isolamento):**
  - Registo de lojistas (`/auth/myshop/register`): possível enumeração de e-mails e retorno de `error.message` bruto ao cliente; verificar limite de requisições na rota.
  - `admin-tenant-scope.ts`: validar se `extractProductIdFromReferer` verifica posse do produto, revisar sub-rotas de pedidos (`orders/*`) e ações em lote/eliminação de uploads.
- **Dia 03 (Bordas, APIs & Tempo Real):**
  - `security.ts`: expiração não-atómica (`pexpire` fire-and-forget) no rate limiter Redis; política de `Origin` ausente em mutações com cookie; profundidade de proxy em `x-forwarded-for`; cabeçalhos de segurança globais.
  - `realtime-events.ts`: limites de SSE apenas em memória por instância; checar reconexão e autorização no replay de `Last-Event-ID`.
- **Dia 04 (Ficheiros, Assinaturas, Vídeo & MCP):**
  - Decidir política estrita para `validateExternalVideoUrl` (corrigindo ou atualizando o contrato de `.mp4` externo arbitrário).
  - Confirmar onde `validateRasterImageUpload` (bytes reais) é chamado vs. uploads pré-assinados diretos para o Tigris.
  - Verificar limites de tamanho efetivo em PUT pré-assinado e uso de `allowRootKey: true` em `readObjectFromTigris`.
- **Dia 05 (Pedidos & Ambiente):**
  - `env.ts`: exigir comprimento mínimo forte nos segredos de produção (atualmente aceita 8 caracteres) e alertar quando `REDIS_URL` não está ativo em produção.
  - Confirmar idempotência e concorrência no registo e conclusão de pedidos via WhatsApp.

---

## 5. Checklist de Handoff para o Dia 02

- [x] Pasta `docs/` organizada por domínio e indexada.
- [x] Documento de estado atual criado (`arquitetura/arquitetura-e-estado-atual.md`).
- [x] Teste de configuração do Tigris corrigido e verde (`58/58` no lote).
- [x] Auditoria inicial de dependências registada (`2` críticas em `next@16.3.8`).
- [x] Achados técnicos priorizados em `seguranca/README.md`.
- [ ] **Amanhã (Dia 02):** Auditar `/auth/myshop/register`, `admin-tenant-scope.ts`, `store-ownership.ts` e middlewares de loja/admin; corrigir enumeração/erros vazados e reforçar testes de isolamento.
