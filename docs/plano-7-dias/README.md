# Operação 7 Dias — Backend Sólido para o 1º Testador

Plano incremental de sete níveis diários para endurecer a segurança, a confiabilidade e a documentação do **MyShop** antes de liberar o acesso ao primeiro lojista piloto na próxima semana.

## Painel de Progresso

| Dia | Nível / Foco | Estado | Registo |
| --- | --- | --- | --- |
| **Dia 01** | Linha de base, testes, auditoria de dependências e organização de `docs/` | **Concluído (com ressalva de `tsc`/`lint` local)** | [dia-01-linha-de-base.md](./dia-01-linha-de-base.md) |
| **Dia 02** | Autenticação, registo de lojistas, sessões e isolamento multi-loja | **Concluído** | `dia-02-auth-e-isolamento.md` *(removido externamente)* |
| **Dia 03** | Bordas HTTP, origem, rate limiting atómico, cabeçalhos e tempo real (SSE) | **Concluído** | [dia-03-apis-limites-e-borda.md](./dia-03-apis-limites-e-borda.md) |
| **Dia 04** | Assinaturas, uploads, validação de vídeo, Tigris, media-proxy e MCP | **Concluído** | [dia-04-ficheiros-assinaturas-e-mcp.md](./dia-04-ficheiros-assinaturas-e-mcp.md) |
| **Dia 05** | Resiliência de pedidos WhatsApp, idempotência, env em produção e logs | **Concluído** | [dia-05-pedidos-e-resiliencia.md](./dia-05-pedidos-e-resiliencia.md) |
| **Dia 06** | Atualizações críticas de dependências, testes em PostgreSQL e runbook de recuperação | **Concluído (com ressalva de PostgreSQL/CI)** | [dia-06-testes-reais-e-recuperacao.md](./dia-06-testes-reais-e-recuperacao.md) |
| **Dia 07** | Smoke tests completos, checklist de staging e decisão Go / No-Go | **Concluído (Go Condicional)** | [dia-07-prontidao-e-testador.md](./dia-07-prontidao-e-testador.md) |
| **Dia 08** | Auditoria profunda de detalhes frágeis (rotas fantasma, UTF-16, JSON `null`, `URIError`, origem e timeouts) | **Concluído (Go Condicional reforçado)** | [dia-08-auditoria-profunda.md](./dia-08-auditoria-profunda.md) |

## Rotina de Execução por Dia

1. Abrir o registo do dia anterior e confirmar os itens pendentes.
2. Trabalhar apenas no escopo do dia atual para evitar regressões cruzadas.
3. Corrigir achados por prioridade (**Crítico → Alto → Médio → Baixo**).
4. Executar testes unitários (`bun test`) e validações aplicáveis, registando apenas resultados reais.
5. Atualizar este painel, o diário do dia e (se a arquitetura mudar) `../arquitetura/arquitetura-e-estado-atual.md`.

## Critério Geral de Pronto para o Primeiro Testador (Dia 7)

- Nenhum risco crítico aberto em dependências ou rotas expostas ao testador.
- Fluxo completo verificado em ambiente real com PostgreSQL: login, criação de loja, produto com imagem, pedido pelo WhatsApp, alerta no painel Admin e conclusão **Entregue e Pago**.
- Isolamento confirmado entre duas contas/lojas diferentes (nenhum vazamento de produtos, pedidos, uploads ou carrinhos).
- Variáveis de ambiente obrigatórias validadas e guia curto de testes entregue ao primeiro utilizador.
