# Operação, Ambiente e Comandos

Guia prático para manter, testar e preparar o ambiente da plataforma **MyShop** rumo ao primeiro teste externo.

---

## 1. Gestor de Pacotes e Lockfile

- **Lockfile presente na raiz:** `bun.lock` (`bun 1.4.5`).
- **Atenção:** Existe também `pnpm-workspace.yaml` (sem `pnpm-lock.yaml`). Use **apenas `bun`** para evitar criar um segundo lockfile e planeie alinhar ou documentar a remoção de `pnpm-workspace.yaml` caso não seja utilizado.

---

## 2. Comandos Seguros de Verificação (Dia 1)

### Testes Unitários (rápidos e seguros)
```bash
# Bateria completa (39 ficheiros, ~5s)
bun test apps/backend/src/lib/__tests__ apps/backend/src/admin/lib/__tests__ apps/storefront/src/lib/__tests__ apps/myshop/src/lib/migration-logic.test.ts apps/media-proxy/src/__tests__

# Testes focados por módulo
bun test apps/backend/src/lib/__tests__/tigris-storage-config.test.ts
bun test apps/backend/src/lib/__tests__/hardening-core.test.ts
bun test apps/backend/src/lib/__tests__/order-lifecycle.unit.spec.ts
```

### Auditoria de Dependências
```bash
bun audit --audit-level=moderate
bun audit --audit-level=critical
```

### Checagens Pesadas (recomenda-se correr em máquina local ou CI com Node 22+)
```bash
# Lint e build do storefront
bun run --cwd apps/storefront lint
bun run --cwd apps/storefront build

# Lint, build e migrações do backend
bun run --cwd apps/backend lint
bun run --cwd apps/backend build
bun run --cwd apps/backend db:migrate
```

> **Nota do Dia 1:** No contentor de desenvolvimento atual, `tsc --noEmit` (backend) e `eslint .` (storefront) excederam o tempo limite. Para evitar bloqueios, execute-os em CI ou ambiente local com mais memória e CPU.

---

## 3. Higiene de Variáveis de Ambiente (`.env.example`)

### Obrigatórias para o teste piloto
- **Base de dados:** `DATABASE_URL` (e `DIRECT_DATABASE_URL` se usar Neon/pooler para migrações).
- **Segredos únicos e fortes (rodar em produção):** `JWT_SECRET`, `COOKIE_SECRET`, `PREVIEW_SECRET`, `REVALIDATE_SECRET`, `MYSHOP_SSR_SECRET`.
- **Checkout WhatsApp:** `CHECKOUT_MODE=whatsapp`, `WHATSAPP_DEFAULT_ORDER_PHONE`, `WHATSAPP_ADMIN_ALERT_EMAIL`.
- **URLs e origens permitidas:** `MEDUSA_BACKEND_URL`, `STOREFRONT_URL`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`, `TRUSTED_HOSTS`.
- **Storefront:** `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `NEXT_PUBLIC_DEFAULT_MYSTORE_SLUG`, `NEXT_PUBLIC_DEFAULT_REGION`.

### Opcionais recomendadas para staging/produção
- **Armazenamento Tigris:** `TIGRIS_ENDPOINT`, `TIGRIS_REGION`, `TIGRIS_BUCKET` (ou `TIGRIS_PRIVATE_BUCKET`), `TIGRIS_BUCKET_VISIBILITY=private`, `TIGRIS_ACCESS_KEY_ID`, `TIGRIS_SECRET_ACCESS_KEY`, `TIGRIS_PUBLIC_URL`.
- **Redis distribuído:** `REDIS_URL` (e `REDIS_SUPPORTS_LUA=true` apenas quando o servidor Redis suportar Lua).
- **Alertas externos:** `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`.
- **Observabilidade e MCP:** `SENTRY_DSN`, `MCP_ENABLED`, `MCP_TOKEN_PEPPER` (obrigatório com >=16 caracteres em produção quando MCP ativo).

### Variáveis legadas (higienizadas no Dia 7)
- `NEXT_PUBLIC_ADYEN_CLIENT_KEY`, `NEXT_PUBLIC_ADYEN_ENVIRONMENT`, `NEXT_PUBLIC_STRIPE_KEY`, `NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY` e `MEDUSA_CLOUD_S3_*` foram comentadas e agrupadas no final de `.env.example` como opcionais/legadas.

---

## 4. Manutenção do Backend

```bash
# Reindexação de pesquisa (requer PostgreSQL e Meilisearch quando ativo)
bun run --cwd apps/backend search:reindex

# Limpeza de dados órfãos de lojas apagadas (verificar antes em modo simulação/dry-run)
bun run --cwd apps/backend store-data:cleanup
```

---

## 5. Runbooks Operacionais

- **Dia 06 — Backup, restauro, rollback e PostgreSQL:** [runbook-backup-restauro-e-rollback.md](./runbook-backup-restauro-e-rollback.md)
- **Dia 07 — Guia curto para o primeiro testador:** [guia-primeiro-testador.md](./guia-primeiro-testador.md)
- **Dia 07 — Checklist de staging e decisão Go / No-Go:** [dia-07-prontidao-e-testador.md](../plano-7-dias/dia-07-prontidao-e-testador.md)
