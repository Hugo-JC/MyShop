# Backup — ligação MCP por ficheiro JSON (retirado)

Esta era a abordagem antiga mostrada no ecrã de ligação: copiar um bloco JSON
`mcpServers` e guardá-lo num ficheiro de configuração do cliente (por exemplo
`mcp.json` no editor, ou `claude_desktop_config.json` em clientes de desktop).

## Porque saiu da interface

1. **Foco errado.** O objetivo do ecrã é ver os aplicativos/IAs ligados à loja e
   como ligar o MCP — não manter um tutorial de ficheiros de configuração.
2. **Frágil.** O ficheiro tem de ser editado à mão em cada máquina, com caminhos
   diferentes em cada cliente; qualquer alteração ao endereço obrigava a repetir
   a edição e a reiniciar o cliente.
3. **Duplicava a informação.** O endereço MCP já é a única informação
   necessária, e pode ser copiado com um clique.
4. **Sessão em browser / mobile ficava de fora.** Nesses clientes não há
   ficheiro JSON a editar.

## Abordagem atual (substituta)

- Mostrar o **endereço MCP** da loja (`<origem>/ucp/mcp`) e o cabeçalho
  `x-mystore-tenant: <slug>` com botão de copiar.
- Deixar o tutorial em segundo plano: uma linha com o local onde colar o
  endereço em cada aplicativo e passos detalhados opcionais.
- Confirmar a ligação com o handshake real (`initialize` + `tools/list`) antes
  de marcar o aplicativo como ligado.

## Conteúdo arquivado

O bloco de exemplo que era apresentado ao utilizador está preservado em
[`mcp.json`](./mcp.json). Não é usado por nenhum ecrã do projeto.
