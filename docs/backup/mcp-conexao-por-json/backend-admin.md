# Backup — tutorial JSON do painel MCP do Admin MyShop (retirado)

Conteúdo que estava no ecrã **Conectar MCP** do backend
(`apps/backend/src/admin/routes/apps/mcp/page.tsx`) antes de o ecrã ser
redesenhado com o mesmo padrão do Estúdio de Temas (PR #18).

## Porque saiu da interface

- O foco do ecrã passou a ser **ver as IAs ligadas** e **ligar um aplicativo**
  com o endereço MCP — o tutorial fica secundário (uma linha + passos
  detalhados opcionais) e nunca em JSON.
- Os blocos JSON incluíam chaves Bearer de exemplo e caminhos locais de cada
  cliente, que ficam desatualizados quando o endereço ou a chave mudam.
- O mesmo conteúdo continua disponível no ecrã **Autorizações MCP** (gerar
  chave técnica) e no endereço MCP do painel.

## Blocos arquivados

### Claude Desktop (chave PAT)

```json
{
  "mcpServers": {
    "myshop": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "<URL_MCP>",
        "--header",
        "Authorization: Bearer <COLOQUE_AQUI_A_SUA_CHAVE_MCP>"
      ]
    }
  }
}
```

### GitHub Copilot / VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "myshop": {
      "type": "http",
      "url": "<URL_MCP>",
      "headers": {
        "Authorization": "Bearer <COLOQUE_AQUI_A_SUA_CHAVE_MCP>"
      }
    }
  }
}
```

### Cursor / outros clientes (`mcp.json`)

```json
{
  "mcpServers": {
    "myshop": {
      "type": "streamable-http",
      "url": "<URL_MCP>",
      "headers": {
        "Authorization": "Bearer <COLOQUE_AQUI_A_SUA_CHAVE_MCP>"
      }
    }
  }
}
```

### Cabeçalho HTTP manual (CLI ou automações)

```text
Authorization: Bearer <COLOQUE_AQUI_A_SUA_CHAVE_MCP>
```

## Abordagem atual

- Endereço MCP (`<origem>/mcp`) com botão de copiar.
- Estado real do servidor (`/admin/mystore/mcp/status` — ferramentas,
  protocolo, lojas ativas).
- Lista de aplicativos ligados (obtida de `/admin/mystore/mcp/grants`) e
  ligação feita por OAuth 2.1 + PKCE ou chave técnica em **Autorizações MCP**.
- Este conteúdo não é usado por nenhum ecrã do projeto.
