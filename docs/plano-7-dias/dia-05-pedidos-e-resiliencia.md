# Dia 05 — Resiliência de Pedidos WhatsApp, Idempotência, Ambiente e Testes

## Objetivo do Dia

Reforçar a validação de segredos e avisos de ambiente em produção (`SEC-07`), proteger o fluxo de registo e conclusão automática de pedidos WhatsApp contra cliques duplos e alertas duplicados, higienizar mensagens de erro e notificações, e eliminar o vazamento de estado que quebrava a suíte de testes em lote (`SEC-11`).

## O Que Foi Feito

### 1. Segredos fortes e alerta de Redis em produção (`SEC-07`)
- **Ficheiro:** `apps/backend/src/lib/env.ts`
- Extraída a função `validateProductionEnv(env)` (testável diretamente) e adicionada `resetBackendEnvCacheForTests()`.
- Em `NODE_ENV=production`, `JWT_SECRET`, `COOKIE_SECRET`, `PREVIEW_SECRET`, `REVALIDATE_SECRET` e `MYSHOP_SSR_SECRET` agora exigem **pelo menos 32 caracteres** e rejeitam valores padrão (`change-me` ou prefixo `mystore-dev-`).
- Quando nenhum `REDIS_URL` (`REDIS_URL`, `EVENTS_REDIS_URL`, `WE_REDIS_URL`, `LOCKING_REDIS_URL`) está definido em produção, o servidor regista um aviso claro informando que rate limiting, cache e limites SSE ficarão apenas em memória por instância.

### 2. Idempotência e proteção contra corrida no fluxo WhatsApp
- **Ficheiros:** `apps/backend/src/workflows/register-whatsapp-order.ts`, `apps/backend/src/workflows/complete-whatsapp-order.ts`, `apps/backend/src/api/admin/mystore/orders/[id]/complete-flow/route.ts` e `apps/backend/src/subscribers/order-notifications.ts`
- `registerWhatsAppOrderWorkflow` passou a coalescer chamadas simultâneas por `cart_id` via `withSingleflight`, validar divergência em `metadata.whatsapp_store_id` e emitir evento SSE com ID determinístico (`order-placed:<orderId>`).
- `completeWhatsAppOrderWorkflow` passou a coalescer cliques simultâneos por `order_id` via `withSingleflight` e a sair imediatamente (sem regravar metadados nem disparar novo evento SSE) quando o pedido já está integralmente pago, entregue e concluído (`already_completed: true`, `steps_executed: []`).
- A rota `POST /admin/mystore/orders/:id/complete-flow` passou a validar o formato e comprimento (`<= 128`) de `orderId` antes de consultar o grafo.
- O subscriber `order-notifications.ts` passou a emitir IDs determinísticos nos eventos SSE e a usar chave de deduplicação em cache (`ms:v1:order-placed-alert:<orderId>`, TTL 1h) para evitar alertas duplicados ao lojista em reentregas de `order.placed`.

### 3. Limpeza e higiene de notificações
- **Ficheiro:** `apps/backend/src/lib/notifications.ts`
- Removidos os blocos `case "merchant-new-order":` e `case "order-completed":` que estavam duplicados em `renderWhatsAppOrderText`.
- `sendResendEmail` passou a bloquear quebras de linha (`\r`/`\n`) em destinatário e remetente.
- `sendWhatsAppCloudMessage` e `sendResendEmail` deixaram de anexar o corpo bruto das respostas de erro de terceiros nas mensagens de exceção (mantendo apenas o código HTTP).

### 4. Isolamento completo da suíte de testes (`SEC-11`)
- **Ficheiro:** `apps/backend/src/lib/__tests__/tenant-resolution.unit.spec.ts`
- Removido o mock global de módulo `jest.mock("../cache", ...)` que substituía `getCachedJson` e `setCachedJson` para todo o processo do `bun test`, passando a usar o cache em memória real com `resetCacheForTests()` em `beforeEach`.
- Adicionado `apps/backend/src/lib/__tests__/day5-resilience.unit.spec.ts` com 5 novos testes cobrindo `validateProductionEnv`, templates WhatsApp, bloqueio de `\r\n` em e-mails e idempotência do plano de conclusão.

## Resultados Reais Verificados

- **Suíte completa de testes unitários do backend (`apps/backend/src`):** **198 pass, 0 fail** (`528 expect()`, 34 ficheiros em `3.98s`).
- **Empacotamento rápido (`bun build --target=node --packages=external`):**
  - `apps/backend/src/lib/env.ts` — 2 módulos (`73ms`)
  - `apps/backend/src/lib/notifications.ts` — 2 módulos (`31ms`)
  - `apps/backend/src/workflows/register-whatsapp-order.ts` — 8 módulos (`20ms`)
  - `apps/backend/src/workflows/complete-whatsapp-order.ts` — 8 módulos (`16ms`)
  - `apps/backend/src/subscribers/order-notifications.ts` — 19 módulos (`21ms`)
  - `apps/backend/src/api/admin/mystore/orders/[id]/complete-flow/route.ts` — 17 módulos (`17ms`)
  - Estado: **aprovado (`DAY5_BUILD_OK`)**.

## Pendências e Notas Honestas

- **Coordenação multi-instância:** `withSingleflight` protege contra cliques duplos dentro da mesma instância Node. Em cenários com múltiplas instâncias simultâneas, a proteção final continua a depender do estado persistido no PostgreSQL (e do Redis para deduplicação de alertas).
- **Verificação de tipos e lint completos:** `tsc --noEmit` no backend e `eslint` completo no storefront continuam a precisar de execução local ou em CI antes do Dia 7.

## Passagem para o Dia 6

Próximo foco: **Atualizações críticas de dependências (`SEC-01` `next`, `SEC-02` `tar`), revisão dos testes de integração em PostgreSQL e criação do runbook de backup/restauro/rollback**.
