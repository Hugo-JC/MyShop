# Documentação MyShop

Índice central da documentação técnica, de segurança e de operação da plataforma **MyShop** (backend Medusa 2.24.2, storefront Next.js 16, landing page e media-proxy).

> **Estado Atual:** **Dia 8 concluído — Go Condicional reforçado** (`next@16.5.3` sem críticas, **246/246 testes unitários verdes**, rotas fantasma `%5B...%5D` removidas e bordas críticas endurecidas). Falta apenas validar staging com PostgreSQL/Redis reais antes de convidar o 1º testador.

## Mapa de Domínios

| Pasta | Propósito | Ponto de entrada |
| --- | --- | --- |
| `arquitetura/` | Estado vivo da plataforma, fluxos ativos, multi-tenancy e módulos | [Arquitetura e Estado Atual](./arquitetura/arquitetura-e-estado-atual.md) |
| `plano-7-dias/` | Plano mestre e diários operacionais (Dia 01 a Dia 07) rumo ao 1º teste externo | [Plano 7 Dias](./plano-7-dias/README.md) |
| `seguranca/` | Registo priorizado de riscos, defesas existentes e controlos por dia | [Visão de Segurança](./seguranca/README.md) |
| `operacao/` | Comandos, ambiente, testes, higiene de variáveis e futuros runbooks | [Guia de Operação](./operacao/README.md) |
| `mcp/` | Especificação, contratos, auditoria e limites do servidor MCP remoto | [MCP Remoto](./mcp/README.md) |
| `design/` | Identidade visual, logotipo e tokens de tema | [Design e Marca](./design/README.md) |
| `backup/` | Backups de configuração e referências | [Backups](./backup/README.md) |
| `arquivo/` | Relatórios históricos preservados (não refletem necessariamente o estado atual) | [Arquivo Histórico](./arquivo/README.md) |

## Atalhos Rápidos

- **Onde ver o estado atual do app hoje:** [arquitetura/arquitetura-e-estado-atual.md](./arquitetura/arquitetura-e-estado-atual.md)
- **O que foi feito no Dia 1:** [plano-7-dias/dia-01-linha-de-base.md](./plano-7-dias/dia-01-linha-de-base.md)
- **O que foi feito no Dia 3:** [plano-7-dias/dia-03-apis-limites-e-borda.md](./plano-7-dias/dia-03-apis-limites-e-borda.md)
- **O que foi feito no Dia 4:** [plano-7-dias/dia-04-ficheiros-assinaturas-e-mcp.md](./plano-7-dias/dia-04-ficheiros-assinaturas-e-mcp.md)
- **O que foi feito no Dia 5:** [plano-7-dias/dia-05-pedidos-e-resiliencia.md](./plano-7-dias/dia-05-pedidos-e-resiliencia.md)
- **O que foi feito no Dia 6:** [plano-7-dias/dia-06-testes-reais-e-recuperacao.md](./plano-7-dias/dia-06-testes-reais-e-recuperacao.md)
- **Fecho e Go / No-Go (Dia 7):** [plano-7-dias/dia-07-prontidao-e-testador.md](./plano-7-dias/dia-07-prontidao-e-testador.md)
- **Auditoria profunda (Dia 8):** [plano-7-dias/dia-08-auditoria-profunda.md](./plano-7-dias/dia-08-auditoria-profunda.md)
- **Guia do primeiro testador:** [operacao/guia-primeiro-testador.md](./operacao/guia-primeiro-testador.md)
- **Backup, restauro e rollback:** [operacao/runbook-backup-restauro-e-rollback.md](./operacao/runbook-backup-restauro-e-rollback.md)
- **Riscos reais encontrados e prioridade:** [seguranca/README.md](./seguranca/README.md)
- **Comandos de teste e ambiente:** [operacao/README.md](./operacao/README.md)

## Convenções de Atualização

- Mantenha a documentação ativa em português claro e atualize `arquitetura/arquitetura-e-estado-atual.md` sempre que mudar um fluxo estrutural.
- Cada dia da operação regista o que foi **verificado de verdade**, o que foi **corrigido**, o que **falhou ou ficou pendente** e o **critério de saída** antes de avançar para o dia seguinte.
- Documentos antigos que não devem guiar novas decisões são movidos para `arquivo/` em vez de apagados, preservando rastreabilidade.
