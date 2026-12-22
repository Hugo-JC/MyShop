# Backup — alterações ao ecrã de ligação MCP do Estúdio de Temas

Data: 22/12/2026

Esta pasta guarda o que foi retirado da interface do Estúdio de Temas
(`apps/storefront/src/modules/theme-studio`) ao redesenhar o ecrã de
**Aplicativos / Conectar MCP**.

## O que foi retirado

| Removido | Onde está o backup | Motivo |
| --- | --- | --- |
| Instruções de ligação por **ficheiro JSON** de configuração (`mcpServers`), com o endereço copiado para dentro de um ficheiro do utilizador | [mcp-conexao-por-json/](./mcp-conexao-por-json/README.md) e [mcp.json](./mcp-conexao-por-json/mcp.json) | O foco passou a ser **ver as IAs/aplicativos ligados** e ligar um novo aplicativo em poucos passos. O ficheiro JSON obrigava a editar ficheiros locais de cada cliente, ficava desatualizado quando o endereço mudava e puxava o ecrã para um tutorial longo em vez de uma ação simples. A ligação passa a ser feita com o **endereço MCP** da loja (e o cabeçalho `x-mystore-tenant`), o que funciona por igual em todos os clientes. |

## O que entrou no lugar

- `apps/storefront/src/modules/theme-studio/components/apps/apps-view.tsx` — vista
  **Aplicativos**: estado real do servidor MCP (`initialize` + `tools/list`),
  endereço MCP com botão de copiar e lista de aplicativos ligados.
- `apps/storefront/src/modules/theme-studio/components/apps/connect-mcp-sheet.tsx`
  — fluxo **Conectar MCP**: escolher o aplicativo, copiar o endereço, confirmar
  a ligação. O tutorial fica secundário (resumo de uma linha + passos detalhados
  opcionais) e nunca em JSON.
- `apps/storefront/src/modules/theme-studio/components/skeletons.tsx` e
  `apps/storefront/src/app/[countryCode]/(main)/theme-studio/loading.tsx` —
  ecrã de carregamento com a forma do estúdio (rail escuro + área de trabalho)
  para que o site não apareça vazio nem perca elementos da sidebar quando está
  lento.
- `apps/storefront/src/modules/theme-studio/components/admin-shell/index.tsx` —
  grupo **Apps** na sidebar (lista de ligados + **Adicionar**) e entrada
  **Aplicativos** na navegação.
- `apps/storefront/src/lib/mcp-status.ts`, `apps/storefront/src/lib/mcp-apps-cookie.ts`
  e `apps/storefront/src/lib/data/apps-actions.ts` — verificação real do MCP e
  persistência dos aplicativos ligados.

## Nota

O backup serve apenas de referência histórica. Não é importado por nenhum ecrã
nem contém segredos; o endereço MCP é público (`<origem>/ucp/mcp`).
