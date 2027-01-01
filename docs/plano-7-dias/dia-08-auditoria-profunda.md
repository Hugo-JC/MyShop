# Dia 08 — Auditoria Profunda de Detalhes Frágeis e Endurecimento

## Objetivo do Dia

Procurar e corrigir pequenos detalhes silenciosos que costumam derrubar aplicações em produção: rotas fantasma duplicadas, crashes por `URIError`, `RangeError`, `NaN`/`Infinity`, JSON `null`/tipos errados, pares substitutos UTF-16 partidos (emojis), origens forjadas por cabeçalhos de proxy, timeouts em falta e comparações inseguras.

---

## Achados Reais e Correções Aplicadas

### 1. Rotas fantasma codificadas (`%5B...%5D`) removidas — **Crítico**
- Foram encontrados **4 ficheiros duplicados** com colchetes codificados no nome da pasta, criados ao lado das rotas reais. No caso de `orders/%5Bid%5D/complete-flow/route.ts`, a validação de `orderId` feita no Dia 5 tinha ido para o ficheiro morto, deixando a rota real `[id]/complete-flow/route.ts` desprotegida.
- **Corrigido:**
  - Validação estrita de `orderId` aplicada na rota real `apps/backend/src/api/admin/mystore/orders/[id]/complete-flow/route.ts`.
  - Validação estrita de `storeId` e de e-mail de alerta (sem espaços/`\r\n`, formato válido) aplicada em `apps/backend/src/api/admin/mystore/stores/[id]/whatsapp/route.ts`.
  - Removidos os 4 ficheiros e diretórios fantasma vazios:
    - `apps/backend/src/api/admin/mystore/orders/%5Bid%5D/complete-flow/route.ts`
    - `apps/backend/src/api/admin/mystore/stores/%5Bid%5D/whatsapp/route.ts`
    - `apps/storefront/src/app/ucp/v1/checkout-sessions/%5Bid%5D/complete/route.ts`
    - `apps/storefront/src/app/%5BcountryCode%5D/%28checkout%29/checkout/page.tsx`
  - Confirmado que zero caminhos com `%` restam em `apps/backend/src/api` e `apps/storefront/src/app`.

### 2. Crash por emoji cortado (`URIError`) no link WhatsApp — **Alto**
- **Ficheiro:** `apps/backend/src/lib/phone.ts`
- `trimmedMessage.slice(0, 3500)` podia cortar um par substituto UTF-16 (ex.: emoji na morada ou nas notas) ao meio, fazendo `encodeURIComponent` lançar `URIError` e derrubar o checkout WhatsApp.
- **Corrigido:** adicionado `truncateUtf16Safe` e remoção de substitutos isolados e caracteres de controlo antes de gerar o link `https://wa.me/...`.

### 3. Proteção numérica e de texto no ciclo de vida de pedidos — **Médio**
- **Ficheiro:** `apps/backend/src/lib/order-lifecycle.ts`
- Adicionados `safeFiniteNumber`, `safePositiveInt` e `sanitizeWhatsAppLine` para eliminar `NaN`/`Infinity` em totais, preços e quantidades, truncar campos longos e remover quebras de linha injetadas em alertas/mensagens WhatsApp.
- `resolveStoreWhatsAppAlertRecipients` passou a validar e-mail estrito (sem `\r\n`, sem espaços, com domínio válido e `<= 254` caracteres).

### 4. Crashes em `decodeURIComponent`, datas inválidas e SSE — **Alto / Médio**
- **`apps/backend/src/lib/admin-tenant-taxonomy.ts`:** `decodeURIComponent(id)` envolvido em `try/catch` (devolve `400` limpo em vez de `URIError` `500` em URLs como `/store/product-categories/%E0%A4%A`).
- **`apps/backend/src/api/admin/mystore/orders/alerts/route.ts`:** proteção contra `created_at` inválido (`RangeError: Invalid time value`), `limit` `NaN` e `total` não finito.
- **`apps/backend/src/api/admin/mystore/events/route.ts`:** listeners `close`/`error` registados antes do primeiro `res.write`, checagem de `res.writableEnded || res.destroyed` e `heartbeat.unref?.()`.

### 5. Proteção de origem por cabeçalhos de proxy no storefront — **Alto**
- **Ficheiro:** `apps/storefront/src/lib/util/site.ts`
- `originFromHeaders` agora só aceita `x-forwarded-proto` igual a `http` ou `https` (fallback `https`) e valida `x-forwarded-host`/`host` com regex estrita (bloqueando caracteres de path/fragment/CRLF/credenciais).

### 6. Rotas HTTP do storefront protegidas contra JSON `null`, `URIError`, DoS e falta de timeout — **Alto**
- **`apps/storefront/src/app/buy/[items]/route.ts`:** `try/catch` em `decodeURIComponent`, limite `MAX_PERMALINK_ITEMS = 50`, `Number.isSafeInteger(quantity)`, validação do ID `base64url` decodificado, `new URL(...)` protegido e normalização do `x-mystore-tenant`.
- **`apps/storefront/src/app/api/revalidate/route.ts`:** validação de objeto simples no corpo JSON, guardas de tipo em `storeSlug`/`salesChannelId`/`reason`, limite de 50 tags (<=128 chars) e validação de slug antes de `revalidatePath`.
- **`apps/storefront/src/app/api/mystore/whatsapp-order/route.ts`:** rejeita JSON `null`/array com `400`, normaliza `x-mystore-tenant` e limita tamanho de todos os campos de texto.
- **`apps/storefront/src/app/api/mystore/wishlist/items/route.ts`:** rejeita JSON `null`/array com `400` e valida `product_id`/`variant_id` (<=128 chars, sem espaços nem barras).
- **`apps/storefront/src/lib/data/wishlist-proxy.ts`:** regex de cookie pré-compilado, `try/catch` em `decodeURIComponent`, validação estrita do valor de cookie encaminhado e `signal: AbortSignal.timeout(8_000)`.
- **`apps/storefront/src/app/api/payment-return/route.ts`:** comparação de `client_secret` em tempo constante com `crypto.timingSafeEqual`.
- **`apps/storefront/src/lib/util/product-structured-data.ts`:** `toJsonLd` agora escapa `<`, `>`, `&`, `\u2028` e `\u2029`.

---

## Resultados Reais Verificados

- **Novos testes criados:**
  - `apps/backend/src/lib/__tests__/day8-hardening.unit.spec.ts` (4 testes cobrindo UTF-16/emojis, `NaN`/`Infinity`, e-mail CRLF e `URIError` em taxonomia)
  - `apps/storefront/src/lib/__tests__/day8-storefront-hardening.test.ts` (2 testes cobrindo `toJsonLd` e `getRequestOrigin`)
- **Bateria unitária completa (47 ficheiros):** **246 pass, 0 fail**:
  - Backend + `media-proxy` + `myshop`: **213 pass, 0 fail** (`551 expect()`, `5.13s`).
  - Storefront: **33 pass, 0 fail** (`14 expect()`, `117ms`).
- **Empacotamento rápido (`bun build --target=node --packages=external`):** **15/15 ficheiros modificados aprovados (`DAY8_BUILD_OK`)**.
- **Testes HTTP ao vivo no servidor Next.js `16.5.3` (porta 3000):**
  - `GET /` → **`200`**
  - `GET /buy/%E0%A4%A` → **`400`**
  - `POST /api/mystore/whatsapp-order` (`null`) → **`400`**
  - `POST /api/mystore/wishlist/items` (`null`) → **`400`**
  - `POST /api/mystore/wishlist/items` (`prod/../../admin`) → **`400`**
  - `POST /api/revalidate` (sem auth) → **`401`**

## Pendências Externas Inalteradas

- Executar `test:integration:http` em PostgreSQL real, `lint`/`tsc`/`build` completos em CI e o smoke test manual **WhatsApp → alerta Admin → Entregue e Pago** em staging antes de convidar o primeiro testador.
