# Runbook — Backup, Restauro, Rollback e Testes em PostgreSQL

Guia prático para proteger os dados da plataforma **MyShop** antes de cada deploy, recuperar rapidamente em caso de falha e executar as suítes reais em PostgreSQL.

---

## 1. Backup Pré-Deploy (PostgreSQL)

Execute sempre antes de aplicar migrações (`db:migrate`), remover lojas em lote ou subir uma versão nova.

- Quando a base estiver atrás de um pooler (ex.: Neon / PgBouncer), use **`DIRECT_DATABASE_URL`** para o backup e para as migrações.
- Guarde o ficheiro fora do servidor da aplicação (armazenamento privado encriptado) e nunca dentro do repositório.

```bash
# Definir a ligação direta sem imprimir credenciais no ecrã
DB_BACKUP_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"
BACKUP_FILE="myshop-backup-$(date -u +%Y%m%dT%H%M%SZ).dump"

# Cópia lógica em formato custom (comprimida e pronta para restauro seletivo)
pg_dump --format=custom --no-owner --no-acl --file="$BACKUP_FILE" "$DB_BACKUP_URL"

# Confirmar que o ficheiro não está corrompido
pg_restore --list "$BACKUP_FILE" > /dev/null && echo "BACKUP_OK: $BACKUP_FILE"
```

---

## 2. Restauro numa Base Limpa

Teste este procedimento em **staging** pelo menos uma vez antes do primeiro testador externo.

```bash
# 1. Criar ou apontar para uma base PostgreSQL vazia de destino
RESTORE_URL="<ligacao-direta-base-limpa>"

# 2. Restaurar dados e esquema
pg_restore --clean --if-exists --no-owner --no-acl --dbname="$RESTORE_URL" "$BACKUP_FILE"

# 3. Alinhar migrações caso a versão alvo tenha alterações pendentes
DATABASE_URL="$RESTORE_URL" DIRECT_DATABASE_URL="$RESTORE_URL" bun run --cwd apps/backend db:migrate
```

### Checagens de Sanidade Após Restauro

```sql
-- Confirmar contagens essenciais
SELECT 'myshop_store' AS tabela, count(*) FROM myshop_store
UNION ALL SELECT 'product', count(*) FROM product
UNION ALL SELECT 'order', count(*) FROM "order"
UNION ALL SELECT 'customer', count(*) FROM customer;

-- Confirmar que não existem lojas sem canal de vendas associado
SELECT id, slug FROM myshop_store WHERE sales_channel_id IS NULL;
```

- Verifique que uma chamada `GET /store/products` com `x-myshop-tenant: <slug>` devolve apenas produtos daquela loja.
- Confirme que `GET /admin/products` com token de outro utilizador **não** expõe produtos da primeira loja.

---

## 3. Procedimento de Rollback

Use quando uma publicação nova apresentar erro 5xx, falha no checkout WhatsApp, erro de login ou vazamento entre lojas.

### A. Rollback de Aplicação (sem alteração destrutiva de esquema)
1. Pausar tráfego de escrita ou ativar manutenção temporária se houver erro em pedidos.
2. Voltar o contentor / commit do **backend** e do **storefront** para a revisão estável anterior.
3. Limpar chaves de cache de aplicação no Redis para evitar respostas antigas ou incompatíveis:
   ```bash
   # Use apenas o prefixo de cache do MyShop; nunca limpe filas BullMQ ou sessões sem necessidade
   redis-cli -u "$REDIS_URL" --scan --pattern "ms:v1:*" | xargs -r redis-cli -u "$REDIS_URL" del
   ```
4. Confirmar saúde básica: storefront (`200 OK` na raiz), login no painel Admin e abertura de uma página de produto.

### B. Rollback com Migração de Base de Dados
- **Preferência:** desenhar migrações sempre de forma **aditiva** (adicionar coluna opcional antes de remover/renomear), permitindo rollback de código sem tocar na base.
- **Migração destrutiva ou corrupção de dados:** não improvise `DROP` em produção. Crie uma nova base a partir do `$BACKUP_FILE` pré-deploy (Secção 2), valide as contagens, troque `DATABASE_URL` e reinicie os serviços apontando para a base restaurada.

### C. Verificação de Ficheiros e Imagens (Tigris)
- Imagens de catálogo ficam isoladas por loja (`myshop/<storeId>/...`). Em caso de rollback de código, não apague objetos no bucket antes de confirmar que nenhum produto ativo aponta para eles.
- Antes de correr limpeza de órfãos em produção, execute sempre em modo de simulação (dry-run):
  ```bash
  bun run --cwd apps/backend store-data:cleanup
  ```

---

## 4. Executar as Suítes Reais em PostgreSQL

Estes testes criam duas contas e duas lojas reais na base de teste e confirmam o isolamento de ponta a ponta. **Exigem PostgreSQL acessível e variáveis de teste configuradas.**

```bash
# Todas as suítes HTTP de integração
bun run --cwd apps/backend test:integration:http

# Suítes individuais (isolamento principal e catálogo/SKUs/imagens/limpeza)
bun run --cwd apps/backend test:integration:http -- integration-tests/http/multi-tenant-isolation.spec.ts
bun run --cwd apps/backend test:integration:http -- integration-tests/http/store-data-isolation.spec.ts
```

> **Nota para o Dia 7:** O fluxo completo de checkout WhatsApp (`register-whatsapp-order`, alerta no painel Admin e `complete-flow` para **Entregue e Pago**) ainda não tem ficheiro dedicado em `integration-tests/http/`. Deve ser testado manualmente no smoke test de staging no **Dia 7** antes do Go / No-Go.
