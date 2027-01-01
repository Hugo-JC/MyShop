# Dia 07 — Prontidão, Smoke Tests, Guia do Testador e Decisão Go / No-Go

## Objetivo do Dia

Concluir a **Operação 7 Dias** com a higiene final de configuração (`SEC-12`), checklist de staging/produção, matriz de smoke tests reais (incluindo o fluxo completo WhatsApp), guia curto para o primeiro testador externo e decisão final **Go / No-Go** baseada exclusivamente em factos verificados.

---

## O Que Foi Feito Hoje

### 1. Higiene de variáveis legadas (`SEC-12`)
- **Ficheiro alterado:** `.env.example`
- Variáveis legadas de pagamento direto (`NEXT_PUBLIC_ADYEN_CLIENT_KEY`, `NEXT_PUBLIC_ADYEN_ENVIRONMENT`, `NEXT_PUBLIC_STRIPE_KEY`, `NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY`) e de S3 legado (`MEDUSA_CLOUD_S3_HOSTNAME`, `MEDUSA_CLOUD_S3_PATHNAME`) foram comentadas e agrupadas numa secção explícita de opcionais/legadas, evitando confusão no preenchimento do `.env` de staging/produção.
- Nenhuma lógica opcional futura do storefront foi removida.

### 2. Guia pronto para enviar ao primeiro testador
- Criado [`docs/operacao/guia-primeiro-testador.md`](../operacao/guia-primeiro-testador.md) em linguagem simples, com passo a passo para criar a loja, adicionar um produto com foto, testar um pedido pelo WhatsApp, confirmar o alerta no painel Admin e marcar o pedido como **Entregue e Pago**.

### 3. Reconfirmação final antes do fecho
- **Dev server storefront:** `http://127.0.0.1:3000/` → **`200 OK`** (`Next.js 16.5.3`).
- **Auditoria crítica:** `bun audit --audit-level=critical` → **0 vulnerabilidades críticas** (`1864 pacotes`).
- **Bateria unitária completa (45 ficheiros):** **240 pass, 0 fail**:
  - Backend + `media-proxy` + `myshop`: **209 pass, 0 fail** (`528 expect()`, `4.19s`).
  - Storefront: **31 pass, 0 fail** (`129ms`).

---

## Resumo da Operação 7 Dias (`SEC-01` a `SEC-12`)

- **Resolvidos no código e verificados por testes:** `SEC-01`, `SEC-03`, `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-08`, `SEC-09`, `SEC-10`, `SEC-11`, `SEC-12` (**11 de 12 itens concluídos**).
- **Mitigado (dependência transitiva só de build):** `SEC-02` (`tar@7.5.24` via `@medusajs/bundler`, sem importação em runtime; acompanhar atualização upstream do Medusa).

---

## Checklist Obrigatório de Staging / Produção (Antes de Convidar o 1º Testador)

### Ambiente e segredos
- [ ] `DATABASE_URL` e `DIRECT_DATABASE_URL` configuradas e migrações aplicadas (`bun run --cwd apps/backend db:migrate`).
- [ ] Segredos únicos e fortes (>= 32 caracteres, gerados com `openssl rand -base64 32`): `JWT_SECRET`, `COOKIE_SECRET`, `PREVIEW_SECRET`, `REVALIDATE_SECRET`, `MYSHOP_SSR_SECRET`.
- [ ] `REDIS_URL` configurado para rate limiting atómico, idempotência e ponte SSE (confirmar `REDIS_SUPPORTS_LUA=true` apenas se o servidor Redis suportar Lua).
- [ ] `CHECKOUT_MODE=whatsapp`, `WHATSAPP_DEFAULT_ORDER_PHONE` e `WHATSAPP_ADMIN_ALERT_EMAIL` preenchidos.
- [ ] `MEDUSA_BACKEND_URL`, `STOREFRONT_URL`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` e `TRUSTED_HOSTS` com os domínios exatos de staging/produção (sem curingas amplos).
- [ ] Proxy de confiança confirmado no servidor/load balancer (cabeçalho de IP real para o rate limit).
- [ ] Se usar Tigris privado: `TIGRIS_ENDPOINT`, `TIGRIS_BUCKET` (ou `TIGRIS_PRIVATE_BUCKET`), `TIGRIS_BUCKET_VISIBILITY=private`, credenciais e política do bucket confirmadas para uploads pré-assinados diretos.
- [ ] Backup inicial da base executado conforme [`runbook-backup-restauro-e-rollback.md`](../operacao/runbook-backup-restauro-e-rollback.md).

### Verificações automáticas fora deste contentor (CI ou máquina local)
- [ ] `bun run --cwd apps/backend lint`
- [ ] `bun run --cwd apps/backend build`
- [ ] `bun run --cwd apps/storefront lint`
- [ ] `bun run --cwd apps/storefront build`
- [ ] `npx --prefix apps/backend tsc --noEmit` (ou equivalente local com memória suficiente)
- [ ] `bun run --cwd apps/backend test:integration:http` (executa `multi-tenant-isolation.spec.ts` e `store-data-isolation.spec.ts` em PostgreSQL real)

---

## Matriz de Smoke Tests (Executar em Staging)

| # | Fluxo | Resultado esperado | Estado neste contentor |
| --- | --- | --- | --- |
| 1 | Registo de novo lojista (`/auth/myshop/register`) e login no Admin | Conta criada, resposta segura em e-mail duplicado, sessão iniciada | Pendente em staging |
| 2 | Criação da **Loja A** e ativação no painel | Loja criada com canal de vendas próprio | Pendente em staging |
| 3 | Upload de imagem de produto (JPG/PNG/WebP) e bloqueio de SVG | Imagem servida no storefront; SVG/vídeo inválido rejeitado | Pendente em staging |
| 4 | Configuração do número de WhatsApp da loja | Número gravado e validado corretamente | Pendente em staging |
| 5 | Cliente preenche dados básicos e clica **Comprar pelo WhatsApp** | Pedido registado no backend (`POST /store/mystore/whatsapp-order`) e link `https://wa.me/...` aberto com resumo correto | Pendente em staging *(sem teste HTTP dedicado ainda)* |
| 6 | Alerta de novo pedido no painel Admin | Badge/alerta aparece (SSE ou polling de 30s) apenas para a loja dona do pedido | Pendente em staging |
| 7 | Clicar em **Concluir Pedido (Entregue e Pago)** (e repetir clique) | Pedido fica concluído, pago e entregue; segundo clique é idempotente sem duplicar alerta | Pendente em staging |
| 8 | Isolamento com uma **Loja B** (segunda conta) | Loja B não vê nem edita produtos, imagens privadas, clientes, carrinhos ou pedidos da Loja A | Coberto em `integration-tests/http/`; pendente correr em PostgreSQL real |
| 9 | Checagem rápida de segurança HTTP | `X-Frame-Options`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e bloqueio de rotas restritas sem auth | Storefront `200 OK` e cabeçalhos confirmados localmente |

---

## Decisão Final: **GO CONDICIONAL**

- **Código e dependências:** **Aprovado** (`0` vulnerabilidades críticas, `11/12` itens de segurança resolvidos, `SEC-02` mitigado em build-time, `240/240` testes unitários verdes e storefront `Next.js 16.5.3` ativo).
- **Condição única para liberar ao 1º testador externo:** executar o checklist de staging acima em ambiente com **PostgreSQL + Redis reais** (`test:integration:http`, `lint`/`build`/`tsc` e o smoke test manual #1–#8, com atenção especial ao fluxo **WhatsApp → alerta Admin → Entregue e Pago**). Assim que esses itens estiverem marcados como verdes, a plataforma está pronta para o primeiro lojista piloto.
