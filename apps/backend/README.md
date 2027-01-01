# MyShop Backend (`@dtc/backend` · Medusa 2.x)

Backend comercial multi-tenant da plataforma **MyShop**, construído sobre **Medusa 2.x**, **PostgreSQL 15+** e **Redis** (opcional em desenvolvimento).

## Módulos Customizados

- **`src/modules/myshop`**: Gestão de lojas (`MyshopStore`), domínios verificados (`StoreDomain`), temas oficiais (`ThemeRelease`), instalações (`StoreThemeInstallation`) e snapshots de publicação/rollback (`ThemePublication`).
- **`src/modules/wishlist`**: Lista de desejos isolada por loja (`tenant`) para clientes autenticados e convidados (com merge automático no login e validação estrita de `sales_channel_id`).

## Regras de Segurança e Isolamento

- **Slugs reservados** (`src/lib/tenant-slug.ts`): Identificadores da plataforma como `myshop`, `mystore`, `lndpage`, `admin`, `api`, `checkout` nunca são aceites como slug de loja.
- **Resolução e Guardrails** (`src/lib/tenant-resolution.ts`, `src/lib/tenant-guard.ts`): Valida `x-mystore-tenant`, deteta conflitos entre query e header, garante vínculo exclusivo entre `MyshopStore` e `SalesChannel` e bloqueia acesso cruzado entre carrinhos, produtos, wishlists e encomendas.
- **Sincronização Medusa ↔ MyShop** (`src/lib/store-sync.ts`, `src/subscribers/store-sync.ts`): Sincroniza lojas do Medusa com `MyshopStore`, cria canais de vendas dedicados e vincula automaticamente às Publishable API Keys ativas.

## Configuração e Comandos

```bash
# 1. Criar .env a partir do modelo
cp .env.template .env

# 2. Correr migrações e criar utilizador admin
npx medusa db:migrate
npx medusa user -e admin@myshop.ao -p supersecret

# 3. Iniciar servidor de desenvolvimento (http://localhost:9000 e Admin em /app)
npm run dev

# 4. Testes unitários e lint
npm run test:unit
npm run lint
```

## Checkout Simplificado e Alertas WhatsApp

O suporte a AppyPay foi removido. Configure no `.env` (ou por loja no Painel Admin em **Definições → Checkout & WhatsApp**):

- `CHECKOUT_MODE=whatsapp` (padrão; use `full` apenas quando reativar o checkout completo)
- `WHATSAPP_DEFAULT_ORDER_PHONE` (número global de recurso para pedidos e alertas)
- `WHATSAPP_ADMIN_ALERT_EMAIL` (e-mail opcional de alerta ao lojista)
