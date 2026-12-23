# Configuração, Aba "Autorizações MCP" e Guia de Ligação

**Data:** 2026-12-21  
**Escopo:** Especificação funcional e visual da futura aba **Autorizações MCP** no painel Admin (`apps/backend/src/admin/routes/settings/mcp-authorizations/page.tsx`, seguindo o padrão nativo `defineRouteConfig` de `settings/stores`, `settings/integrations` e `settings/payments`) + guia de ligação para lojistas.

> **Regra obrigatória de fiabilidade:** Esta aba **nunca** deve usar `sandbox-store` (`localStorage`) nem simular sucesso em caso de erro de rede. Se revogar ou desligar uma loja falhar, o painel deve exibir erro claro e manter o estado real do servidor.

---

## 1. Endpoints Admin Necessários (Sessão Humana Exclusiva)

Todos os endpoints abaixo exigem autenticação Admin humana (`authenticate("user", ["session", "bearer"])`) e **rejeitam expressamente tokens MCP**:

| Método & Rota | Finalidade |
| --- | --- |
| `GET /admin/mystore/mcp/stores` | Lista todas as lojas `myshop_store` com o respetivo estado em `mcp_store_authorization` (ou desativada por defeito). |
| `PUT /admin/mystore/mcp/stores/:storeId` | Liga/desliga a loja no MCP (**Kill-Switch**), define `access_mode` (`full` \| `read_only` \| `disabled`), `allowed_domains`, `max_bulk_items`, `max_discount_percent_auto` e flags de aprovação. |
| `DELETE /admin/mystore/mcp/stores/:storeId` | Remove a loja do MCP imediatamente (`enabled: false`, `access_mode: "disabled"`), remove-a de `active_store_id` dos grants afetados e regista na auditoria. |
| `GET /admin/mystore/mcp/grants` | Lista ligações OAuth (ChatGPT, Claude) e chaves Bearer (PAT) ativas/revogadas. |
| `POST /admin/mystore/mcp/tokens` | Gera uma nova chave Bearer opaca (`msmcp_live_...`), devolvida **apenas nesta resposta**. |
| `POST /admin/mystore/mcp/grants/:grantId/revoke` | Revoga imediatamente uma sessão OAuth ou chave Bearer. |
| `GET /admin/mystore/mcp/approvals` | Lista pedidos `mcp_pending_action` (`pending` por defeito, mais histórico recente). |
| `POST /admin/mystore/mcp/approvals/:actionId/approve` | Executa o workflow associado à ação pendente com validação de `payload_hash` e expiração. |
| `POST /admin/mystore/mcp/approvals/:actionId/reject` | Marca o pedido como `rejected` com motivo opcional. |
| `GET /admin/mystore/mcp/audit` | Consulta paginada e filtrável de `mcp_audit_log` (por loja, cliente, ferramenta, decisão e intervalo de datas). |

---

## 2. Estrutura da Nova Aba "Autorizações MCP" no Painel Admin

Organizada em **4 sub-abas limpas** no mesmo estilo visual Shopify do painel Admin existente:

### 2.1 Lojas Autorizadas (Kill-Switch Multi-Loja)
- **Cartão de resumo rápido:** URL público do servidor MCP (`https://.../mcp`) com botão **Copiar URL**, contador de lojas ligadas ao MCP e aviso discreto sobre a política de segurança em 3 camadas.
- **Lista de lojas com controlo individual:**
  - Interruptor principal **Ativo no MCP** (desligar corta o acesso do agente na hora, mesmo se o utilizador pedir no chat).
  - Seletor de modo: **Completo (com aprovações)**, **Só Leitura** ou **Desligado**.
  - Checkboxes de domínios permitidos: Catálogo, Inventário, Encomendas, Clientes, Descontos, Temas (rascunho), Media, Notificações, Financeiro (só com aprovação).
  - Botão **Configurar Limites**: `max_bulk_items` (default `25`), `max_discount_percent_auto` (default `20%`), toggles de aprovação (sempre ligados por defeito).
  - Botão **Remover do MCP** com confirmação inline.

### 2.2 Clientes e Chaves Ligadas (OAuth & PAT)
- Tabela de sessões OAuth (mostrando nome do cliente ex.: ChatGPT / Claude, utilizador proprietário, lojas permitidas, loja ativa atual, último uso, expiração) com botão **Revogar**.
- Botão **Gerar Chave Bearer (PAT)** para integrações técnicas (Cursor, Claude Desktop via bridge, scripts):
  - Modal com rótulo, validade obrigatória (30 / 90 / 365 dias), seleção de lojas (`todas as autorizadas` ou `selecionadas`) e escopos.
  - Exibição única da chave com aviso claro para copiar agora.

### 2.3 Aprovações Pendentes (Confirmação Humana)
- Badge numérico na sub-aba sempre que houver pedidos `pending`.
- Cada cartão mostra:
  - Loja alvo e categoria de risco (`Exclusão`, `Financeiro`, `Publicar Tema`, `Desconto Alto`, `Lote Grande`).
  - Cliente IA e utilizador que originou o pedido.
  - Resumo claro do impacto + botão expansível para ver os detalhes técnicos sanitizados.
  - Tempo restante até expiração (`TTL 10 min`).
  - Ações: **Aprovar e Executar** e **Rejeitar**.

### 2.4 Auditoria
- Tabela paginada com filtros por **Loja**, **Cliente IA**, **Ferramenta** e **Decisão** (`Executada`, `Pendente`, `Bloqueada — Loja Revogada`, `Bloqueada — Política`, `Erro`).
- Exibe carimbo de tempo, `correlation_id`, duração (`ms`) e argumentos sanitizados.

---

## 3. Fluxo de Consentimento OAuth 2.1 (Browser)

Quando o lojista liga o ChatGPT ou o Claude ao URL do MCP:
1. O cliente descobre `/.well-known/oauth-protected-resource` e abre `/oauth/authorize?...` no browser.
2. Se não houver sessão Admin ativa, redireciona para o ecrã de login Admin existente (`/app/login?redirect=...`, suportando email/password e Google).
3. Após login, mostra o ecrã **Autorizar Ligação MCP**:
   - *"O cliente **ChatGPT** pede acesso para gerir as tuas lojas."*
   - Lista de escopos traduzidos para português simples (ex.: *"Ler e editar produtos e stock"*, *"Criar rascunhos de tema (publicação exige sempre a tua aprovação)"*).
   - Checkboxes das lojas que estão **ativas** na aba **Autorizações MCP** (se nenhuma estiver ativa, mostra aviso com botão para ativar uma loja primeiro).
   - Botões **Autorizar** e **Cancelar**.
4. Ao autorizar, o browser redireciona de volta ao ChatGPT/Claude com `code` (PKCE `S256`, TTL 60s) e a ligação fica concluída.
5. O desafio OAuth inicial anuncia os escopos MCP suportados para o cliente os poder solicitar no consentimento. Ligações antigas mantêm as permissões originais: para as atualizar, revoga a sessão em **Autorizações MCP** e volta a ligar o MyShop no cliente de IA.

> **Sem configuração manual:** em clientes com suporte a MCP remoto e OAuth, o MyShop gere as credenciais automaticamente após o login e o consentimento. PAT e ficheiros JSON são apenas para clientes técnicos que não suportam este fluxo; não há instalação automática universal em aplicações móveis, pois cada cliente controla o seu próprio processo para adicionar conectores.

---

## 4. Guia Rápido de Ligação para Lojistas Angolanos

### ChatGPT (Custom Connector / Apps)
1. No painel Admin da loja, abre **Definições -> Autorizações MCP** e ativa as lojas que queres gerir.
2. Copia o URL do servidor MCP (`https://<dominio-da-api>/mcp`).
3. No ChatGPT, abre as definições de **Connectors / Apps (MCP)** e adiciona um novo conector remoto colando o URL.
4. Quando o ChatGPT pedir autenticação, inicia sessão na tua conta Admin e aprova as lojas desejadas.
5. Testa com: *"Qual é a minha loja ativa e quais são os 5 produtos mais recentes?"*

### Claude (Custom Connectors)
1. Garante que pelo menos uma loja está ativa em **Definições -> Autorizações MCP**.
2. No Claude, acede a **Settings -> Connectors -> Add custom connector**.
3. Cola o URL `https://<dominio-da-api>/mcp` e conclui o login OAuth no browser.
4. Para mudar de loja numa conversa, basta dizer: *"Muda para a loja [nome/slug] e mostra as encomendas de hoje."*

### Clientes Técnicos (Cursor / CLI / Automações)
1. Na aba **Autorizações MCP -> Clientes e Chaves**, cria uma chave Bearer (`msmcp_live_...`) com apenas as lojas e escopos necessários.
2. Configura o cliente MCP com transporte `streamable-http`, URL `https://<dominio-da-api>/mcp` e header:
   ```http
   Authorization: Bearer msmcp_live_...
   ```

---

## 5. Exemplo Real de Conversa Segura

> **Lojista:** *"Muda para a loja CapShop e cria 2 camisolas pretas a 12.500 Kz em rascunho."*  
> **Agente:** Troca contexto via `switch_active_store("capshop")`, verifica moeda `AOA`, chama `create_product` (camada Verde) e confirma os links/IDs criados.
>
> **Lojista:** *"Ótimo, agora aplica o tema Obsidian Noir e publica já na loja."*  
> **Agente:** Atualiza o rascunho (`switch_theme_draft`, camada Verde), valida contraste WCAG AA (`validate_theme`) e pede publicação (`publish_theme`, camada Amarela). Devolve: *"O rascunho está pronto e aprovado nos testes de contraste. Como publicar altera a loja ao vivo, abri o pedido `#mcp_act_...` — abre **Definições -> Autorizações MCP -> Aprovações Pendentes** no painel para confirmar nos próximos 10 minutos."*
