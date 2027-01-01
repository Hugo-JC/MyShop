# Dia 06 — Atualizações Críticas de Dependências, Testes em PostgreSQL e Runbook de Recuperação

## Objetivo do Dia

Resolver os riscos críticos de dependências (`SEC-01`), avaliar e documentar a dependência transitiva restante (`SEC-02`), revisar as suítes reais de isolamento em PostgreSQL e criar o runbook de backup, restauro e rollback antes do Go / No-Go do Dia 7.

## O Que Foi Feito

### 1. Correção crítica do Next.js (`SEC-01`)
- **Ficheiro alterado:** `apps/storefront/package.json` (e `bun.lock` atualizado via `bun install`)
- `next` e `eslint-config-next` foram atualizados de **`16.3.8`** para **`16.5.3`**, mantendo compatibilidade total com `react@19.0.5`, `eslint@^10.17.0` e `typescript@^6.0.3`.
- A auditoria `bun audit --audit-level=critical` passou a reportar **0 vulnerabilidades críticas** (1864 pacotes verificados), eliminando as 2 falhas críticas e 1 alta do `next`.
- O servidor de desenvolvimento (`apps/storefront`) arrancou com **`Next.js 16.5.3`** na porta **3000** e respondeu `200 OK` com todos os cabeçalhos de segurança esperados.

### 2. Avaliação de `tar@7.5.24` (`SEC-02`)
- `bun audit --audit-level=high` reporta **21 avisos altos**, todos vindos da mesma dependência transitiva de build:
  `@dtc/backend > @medusajs/medusa > @medusajs/bundler > @vercel/nft > @mapbox/node-pre-gyp > tar`.
- Foi verificado em todo o código de runtime (`apps/backend/src`, `apps/storefront/src`, `apps/media-proxy/src`, `apps/myshop/src`) que **não existe nenhuma importação de `tar` em execução** (`NO_RUNTIME_TAR_IMPORT`).
- A correção no upstream exige mudança de versão principal (`tar >= 8.0.2`). Forçar `overrides` manuais agora traria risco desnecessário de quebrar o empacotamento do Medusa; portanto o item fica registado como **mitigado (uso exclusivo em build)**, devendo ser reavaliado quando o Medusa atualizar `@medusajs/bundler`.

### 3. Revisão das suítes reais em PostgreSQL
As duas suítes existentes em `apps/backend/integration-tests/http/` foram lidas por completo:
- **`multi-tenant-isolation.spec.ts`:** testa duas contas e duas lojas reais contra isolamento de produtos, canais de vendas, variantes, stock/reservas, clientes, grupos de clientes, pedidos, devoluções, trocas, reclamações e eliminação segura de loja.
- **`store-data-isolation.spec.ts`:** testa reutilização do mesmo SKU entre lojas distintas, bloqueio de SKU duplicado na mesma loja, isolamento de tags/tipos/coleções/categorias, remoção completa ao apagar loja, upload e serviço de imagens (via rota MyShop e nativa) e limpeza de órfãos (`cleanupOrphanStoreData`).
- **Lacuna registada para o Dia 7:** ainda não existe teste HTTP automatizado dedicado ao fluxo de checkout WhatsApp (`register-whatsapp-order`, alerta no painel Admin e `complete-flow` -> **Entregue e Pago**). Este fluxo entra como passo obrigatório no smoke test de staging.
- **Execução neste ambiente:** não há `DATABASE_URL` nem ficheiro `.env` configurado neste contentor (`NO_DATABASE_URL`, `NO_ENV_FILE`), pelo que as suítes HTTP não puderam correr aqui e ficam pendentes de execução em staging/CI.

### 4. Runbook de backup, restauro e rollback
- Criado [`docs/operacao/runbook-backup-restauro-e-rollback.md`](../operacao/runbook-backup-restauro-e-rollback.md) cobrindo backup pré-deploy (`pg_dump -Fc` via `DIRECT_DATABASE_URL`), restauro em base limpa com checagens SQL, rollback de código com limpeza seletiva do prefixo `ms:v1:*` no Redis, cuidados com imagens no Tigris e comandos exatos para correr as suítes PostgreSQL.
- Link adicionado em [`docs/operacao/README.md`](../operacao/README.md).

### 5. Notas adicionais de configuração (`next.config.js`)
- `dangerouslyAllowSVG` não está ativo (padrão seguro `false`).
- `Content-Security-Policy-Report-Only` está ativo em modo de observação (recomendado migrar para enforcement após validar os logs no staging).
- `dangerouslyAllowLocalIP` fica ligado apenas fora de produção ou quando o backend está em `localhost`/`127.0.0.1`/`::1`.

## Resultados Reais Verificados

- **Versão instalada:** `next@16.5.3` (`apps/storefront/node_modules/next/package.json`).
- **Auditoria de segurança:**
  - `bun audit --audit-level=critical` — **0 vulnerabilidades críticas** (`1864 pacotes`, `258ms`).
  - `bun audit --audit-level=high` — **21 avisos altos** (todos em `tar@7.5.24`, build-time transitivo).
- **Testes unitários completos após atualização:** **240 pass, 0 fail** (45 ficheiros):
  - Backend + `media-proxy` + `myshop`: **209 pass, 0 fail** (`528 expect()`, 36 ficheiros, `4.80s`).
  - Storefront: **31 pass, 0 fail** (9 ficheiros, `111ms`).
- **Smoke check HTTP do storefront:** `http://127.0.0.1:3000/` retornou **`200 OK`** com cabeçalhos de segurança.

## Pendências Honestas (Para Staging / CI)

- Executar `bun run --cwd apps/backend test:integration:http` contra um PostgreSQL real.
- Executar `tsc --noEmit` (backend), `eslint` completo e `next build` / `medusa build` em CI ou máquina local.
- Validar manualmente o fluxo completo **WhatsApp → alerta Admin → Entregue e Pago** em staging (Dia 7).

## Passagem para o Dia 7

Próximo foco: **Limpeza/higiene de variáveis legadas (`SEC-12`), checklist de staging, matriz de smoke tests, guia curto para o primeiro testador e decisão Go / No-Go**.
