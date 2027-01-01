# Arquitetura e Estado Atual — MyShop

**Última atualização:** Dia 8 — Auditoria Profunda (`2027-01-01`) — **Go Condicional reforçado** (validação final em staging/PostgreSQL pendente)  
**Propósito:** Fonte única de verdade sobre o estado real da plataforma MyShop (substitui o antigo `document.md` e relatórios isolados).

---

## 1. Visão Geral da Stack

| Camada | Tecnologia | Papel |
| --- | --- | --- |
| Backend & Admin | Medusa `2.24.2`, Node `>=22.23.4`, TypeScript `6.0.3`, Zod `4.6.7`, Vite `8.4.4`, React `19.3.1` | APIs multi-loja, painel Admin, workflows, módulos `myshop` e `wishlist`, MCP remoto |
| Storefront | Next.js `16.5.3`, React `19.0.5`, Tailwind CSS `3.4.19` | Lojas públicas por caminho (`/{slug}/{país}`), proxy multi-tenant, checkout WhatsApp |
| Landing Page | `apps/myshop` | Página comercial em Kwanza (AOA), simulador de migração, planos e FAQ |
| Proxy de Mídia | `apps/media-proxy` (Cloudflare Worker) | Entrega pública em borda para imagens do bucket privado Tigris |
| Dados & Apoio | PostgreSQL, Redis (opcional/fallback em memória), Tigris S3, Meilisearch, Resend, Sentry, Trigger.dev | Persistência, cache/eventos, armazenamento de ficheiros, pesquisa, alertas e tarefas |

> **Nota de gestor de pacotes:** A raiz do repositório contém `bun.lock` (gestor ativo `bun 1.4.5`) e também `pnpm-workspace.yaml` sem `pnpm-lock.yaml`. Consulte [`../operacao/README.md`](../operacao/README.md) para manter um único lockfile.

---

## 2. Estado Funcional Atual

### Pagamentos e Checkout
- **AppyPay removido:** Rotas, módulos, webhooks, botões e variáveis de ambiente do AppyPay foram removidos do runtime e do `.env.example`.
- **Checkout ativo (`CHECKOUT_MODE=whatsapp` por omissão):**
  - O fluxo bruto multi-etapas e o endpoint UCP de conclusão direta estão desativados (respondem `503` quando `CHECKOUT_MODE !== "full"`).
  - No storefront, o cliente preenche dados básicos de entrega/contacto e clica em **Comprar pelo WhatsApp**, registando o pedido no backend (`POST /store/mystore/whatsapp-order`) e abrindo um link `https://wa.me/...` seguro com mensagem preenchida.
  - No painel Admin, há indicador de novos pedidos (SSE + polling a cada 30s) via `GET /admin/mystore/orders/alerts`, configuração por loja em `GET/POST /admin/mystore/stores/:id/whatsapp` e botão de 1 clique **Concluir Pedido (Entregue e Pago)** via `POST /admin/mystore/orders/:id/complete-flow` (idempotente).

### Multi-Tenancy e Isolamento
- **Roteamento público:** `/{slug-da-loja}/{país}` com slugs reservados bloqueados (`myshop`, `mystore`, `admin`, `api`, `checkout`, etc.).
- **Isolamento de loja ativa no Admin:** Middlewares dedicados (`admin-tenant-scope.ts`) filtram produtos, pedidos, rascunhos, canais de venda, lojas e uploads pelo canal da loja ativa pertencente à conta autenticada (`owner_user_id`), falhando fechado quando não há loja ativa.
- **Isolamento no Storefront:** Cookies de carrinho e favoritos de convidado são segregados por slug; o proxy remove cabeçalhos internos `x-mystore-*` / `x-myshop-*` enviados pelo cliente.

### Armazenamento de Ficheiros e Tempo Real
- **Tigris Storage (privado por omissão):** Pastas públicas (`products`, `brand`, `hero`, `editorial`, `themes`) são entregues via proxy backend (`/media/...` ou `MEDUSA_BACKEND_URL/media/...`, com fallback local em desenvolvimento para `http://localhost:9000/media`) ou Cloudflare Worker (`TIGRIS_PUBLIC_URL`). Pastas restritas (`invoices`, `digital`, `documents`) ficam sempre bloqueadas no acesso público.
- **Validação de imagens:** Existe validação de tipo real por assinatura de bytes (`validateRasterImageUpload`), bloqueio de SVG/vídeo/HTML/XML e isolamento por prefixo `myshop/<storeId>/`.
- **Eventos em tempo real (SSE):** Hub limitado por loja e por utilizador com replay curto por `Last-Event-ID` e ponte opcional via Redis Pub/Sub.

### MCP Remoto Multi-Loja
- Implementado no backend com OAuth 2.1 + PKCE (`S256`), descoberta well-known, gateway Streamable HTTP e aprovação humana em 2 passos para ações sensíveis. Documentação completa em [`../mcp/README.md`](../mcp/README.md).

---

## 3. Estado Verificado (Fecho do Dia 8)

| Verificação | Resultado Real | Observação |
| --- | --- | --- |
| Testes unitários (`bun test`, 47 ficheiros) | **246 pass, 0 fail** | 213 backend/`media-proxy`/`myshop` (`5.13s`) + 33 storefront (`117ms`) |
| Auditoria crítica (`bun audit --audit-level=critical`) | **0 vulnerabilidades críticas** | `next` e `eslint-config-next` atualizados para `16.5.3` |
| Auditoria alta (`bun audit --audit-level=high`) | **21 avisos altos (build-time)** | Todos em `tar@7.5.24` (transitiva via `@medusajs/bundler`, sem uso em runtime) |
| Storefront dev server (`http://127.0.0.1:3000/`) | **`200 OK`** | Bordas ao vivo (`null`, `%E0%A4%A`, path traversal) respondendo `400` limpo |
| Segurança (`SEC-01` a `SEC-12` + Dia 8) | **11 concluídos, 1 mitigado + auditoria extra** | Rotas fantasma `%5B...%5D` removidas, UTF-16/JSON/origem endurecidos |
| `test:integration:http` (PostgreSQL) | **Pendente em staging** | Contentor sem `DATABASE_URL`/`.env`; smoke test WhatsApp também pendente |
| `tsc --noEmit` / `eslint` / `build` completos | **Pendente em CI/local** | Excedem limite de tempo neste contentor |

---

## 4. Documentos Relacionados

- **Plano de 7 Dias:** [`../plano-7-dias/README.md`](../plano-7-dias/README.md)
- **Relatório Final (Dia 7 / Go Condicional):** [`../plano-7-dias/dia-07-prontidao-e-testador.md`](../plano-7-dias/dia-07-prontidao-e-testador.md)
- **Auditoria Profunda (Dia 8):** [`../plano-7-dias/dia-08-auditoria-profunda.md`](../plano-7-dias/dia-08-auditoria-profunda.md)
- **Guia do Primeiro Testador:** [`../operacao/guia-primeiro-testador.md`](../operacao/guia-primeiro-testador.md)
- **Runbook de Backup e Rollback:** [`../operacao/runbook-backup-restauro-e-rollback.md`](../operacao/runbook-backup-restauro-e-rollback.md)
- **Registo de Segurança:** [`../seguranca/README.md`](../seguranca/README.md)
- **Operação e Ambiente:** [`../operacao/README.md`](../operacao/README.md)
- **MCP Remoto:** [`../mcp/README.md`](../mcp/README.md)
