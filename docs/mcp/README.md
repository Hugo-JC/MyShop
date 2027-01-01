# Documentação — MCP Remoto Multi-Loja (MyShop / MyStore)

Esta pasta reúne toda a especificação técnica, auditoria de segurança, contratos formais, limites de autonomia e roteiro de execução para ligar **agentes de IA remotos** (ChatGPT, Claude e outros clientes MCP) às lojas dos lojistas angolanos sobre o backend **Medusa 2.24.2** (`apps/backend`).

> **Estado atual:** **Plano 2 implementado** no backend (`apps/backend`), com testes unitários (`12/12` em `mcp-core.unit.spec.ts` e `3/3` em `store-cleanup.unit.spec.ts`) e `medusa lint` sem erros (`0 errors, 32 warnings`). Pendente em ambiente real: `medusa db:migrate` em PostgreSQL, segredos de produção (`MCP_TOKEN_PEPPER` e `MCP_OAUTH_SIGNING_KEY_PEM`), verificação do `medusa build` e handshake OAuth ao vivo com ChatGPT/Claude.

### Endpoints e Rotas Implementadas

- **Descoberta OAuth 2.1:** `GET /.well-known/oauth-protected-resource`, `GET /.well-known/oauth-protected-resource/mcp`, `GET /.well-known/oauth-authorization-server`, `GET /.well-known/jwks.json`
- **OAuth 2.1 + PKCE (`S256`):** `GET /oauth/authorize`, `POST /oauth/token`, `POST /oauth/revoke`, `POST /oauth/register` (DCR opcional atrás de `MCP_ALLOW_DCR`)
- **Gateway MCP (Streamable HTTP *stateless*):** `POST /mcp`
- **Painel Admin:** `/app/settings/mcp-authorizations` (aba **Autorizações MCP**) e `/app/mcp-consent` (ecrã de consentimento OAuth 2.1)
- **API Admin (bloqueia tokens MCP):** `/admin/mystore/mcp/stores`, `/admin/mystore/mcp/stores/:storeId`, `/admin/mystore/mcp/grants`, `/admin/mystore/mcp/grants/:grantId/revoke`, `/admin/mystore/mcp/tokens`, `/admin/mystore/mcp/approvals`, `/admin/mystore/mcp/approvals/:actionId/approve`, `/admin/mystore/mcp/approvals/:actionId/reject`, `/admin/mystore/mcp/audit`, `/admin/mystore/mcp/oauth/consent`

### Variáveis de Ambiente (`MCP_*`)

`MCP_ENABLED`, `MCP_PUBLIC_URL`, `MCP_OAUTH_ISSUER`, `MCP_OAUTH_SIGNING_KEY_PEM`, `MCP_TOKEN_PEPPER`, `MCP_ALLOW_DCR`, `MCP_APPROVAL_TTL_SECONDS`, `MCP_MAX_BULK_ITEMS`.

## Decisões Arquiteturais Confirmadas

| Eixo | Decisão Adotada |
| --- | --- |
| **Transporte MCP** | **Streamable HTTP** em modo *stateless* (compatível com escala horizontal em Cloud Run; substitui HTTP+SSE legado). |
| **Autenticação** | **Híbrido Moderno:** **OAuth 2.1 + PKCE (`S256`)** com descoberta padrão (**RFC 9728**, **RFC 8414**, **RFC 8707**, suporte a CIMD/DCR) para ChatGPT/Claude + **chaves Bearer opacas revogáveis** (armazenadas apenas com hash `SHA-256`) para clientes técnicos e automações. |
| **Escopo Multi-Loja** | **Híbrido Dinâmico + Kill-Switch:** o agente pode operar em várias lojas autorizadas e **trocar de loja quando o lojista especificar no prompt**, mas **todas** as chamadas validam em tempo real a tabela da nova aba **Autorizações MCP** no painel Admin. Desligar/remover uma loja corta o acesso imediatamente. |
| **Autonomia e Limites** | **3 camadas:** (1) leitura, rascunhos e operação corrente executam diretamente; (2) **exclusões**, **operações financeiras** e **publicação de tema** exigem **confirmação humana explícita em 2 passos**; (3) ações críticas de plataforma ficam **permanentemente bloqueadas**. |
| **Contexto de Negócio** | Focado em lojistas angolanos: **AOA / Kz**, checkout simplificado via WhatsApp (AppyPay removido), WhatsApp Cloud API, Resend, nomes de loja dinâmicos e textos em português. |

## Índice dos Documentos

1. **[Auditoria Pente Fino e Prontidão de Segurança](./auditoria-pente-fino-seguranca.md)** — achados atualizados do backend (`apps/backend`), riscos adicionais descobertos na segunda inspeção, gate de compatibilidade **Zod 4 + CJS/ESM** e critérios de aceitação P0/P1 pré-MCP.
2. **[Arquitetura Técnica do Servidor MCP Remoto](./arquitetura-mcp-remoto.md)** — desenho modular, fluxo OAuth 2.1, descoberta well-known, estratégia *stateless* Streamable HTTP, decisão de runtime (in-process vs serviço satélite ESM), modelo de dados MCP, resolução de contexto multi-loja e motor de aprovação humana.
3. **[Catálogo de Contratos MCP (Tools, Resources e Prompts)](./contratos-tools-resources-prompts.md)** — especificação completa das ferramentas, recursos e prompts guiados, mapeados para os workflows e serviços reais do backend, com escopos, políticas e erros padronizados.
4. **[Limitações e Governança do Agente de IA](./limitacoes-agente-ia.md)** — documento explícito de limites: o que o agente pode fazer livremente, o que requer confirmação, o que nunca pode fazer, tetos numéricos, defesa contra *prompt injection* e proteção de dados (PII/segredos).
5. **[Configuração, Aba "Autorizações MCP" e Guia de Ligação](./configuracao-autorizacoes-e-guia-ligacao.md)** — especificação funcional/visual da aba no painel Admin (ligar/remover lojas do MCP, escopos, sessões, tokens, fila de aprovações, auditoria) e guia prático para ChatGPT, Claude e clientes técnicos.
6. **[Plano 2 — Roteiro de Execução (Modo Max)](./plano-2-execucao-max.md)** — plano faseado de implementação pronta para arranque imediato com critérios claros de conclusão (*Definition of Done*).

## Documentos Relacionados

- [`../arquitetura/arquitetura-e-estado-atual.md`](../arquitetura/arquitetura-e-estado-atual.md) — estado atual vivo da plataforma.
- [`../seguranca/README.md`](../seguranca/README.md) — registo priorizado de segurança da Operação 7 Dias.
- [`../arquivo/relatorio-analise-backend.md`](../arquivo/relatorio-analise-backend.md) — inventário histórico do backend (arquivado).
- [`../arquivo/relatorio-migracao-tenancy.md`](../arquivo/relatorio-migracao-tenancy.md) — histórico da migração para tenancy baseado em path (arquivado).
