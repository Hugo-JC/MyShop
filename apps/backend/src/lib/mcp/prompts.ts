import { z } from "@medusajs/framework/zod"
import type { McpServer } from "@modelcontextprotocol/server"

export function registerMcpPrompts(server: McpServer) {
  server.registerPrompt(
    "criar_produto_angola",
    {
      title: "Criar Produto em Angola (AOA/Kz)",
      description: "Cria um produto completo com copy em portugues e preco em Kwanzas.",
      argsSchema: {
        store_slug: z.string().optional(),
        nome: z.string(),
        preco_aoa: z.string(),
        categoria: z.string().optional(),
      },
    },
    ({ store_slug, nome, preco_aoa, categoria }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Ajuda-me a criar o produto "${nome}" ${store_slug ? `na loja "${store_slug}"` : "na minha loja ativa"} por ${preco_aoa} Kz (AOA)${categoria ? ` na categoria "${categoria}"` : ""}. Escreve uma descricao clara e persuasiva para clientes em Angola, valida primeiro a loja ativa e cria o produto em rascunho.`,
          },
        },
      ],
    })
  )

  server.registerPrompt(
    "revisar_e_melhorar_tema",
    {
      title: "Revisar e Melhorar Tema (Rascunho)",
      description: "Melhora cores e textos respeitando contraste WCAG AA sem publicar diretamente.",
      argsSchema: {
        store_slug: z.string().optional(),
        estilo: z.string().optional(),
      },
    },
    ({ store_slug, estilo }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Consulta o tema atual ${store_slug ? `da loja "${store_slug}"` : "da loja ativa"}, verifica os guardrails WCAG AA e propoe melhorias ${estilo ? `no estilo "${estilo}"` : "modernas"}. Grava apenas no rascunho (update_theme_draft) e devolve o link de pre-visualizacao sem publicar.`,
          },
        },
      ],
    })
  )

  server.registerPrompt(
    "resumo_diario_loja",
    {
      title: "Resumo Diario da Loja",
      description: "Lista encomendas recentes, stock baixo e aprovacoes pendentes.",
      argsSchema: {
        store_slug: z.string().optional(),
      },
    },
    ({ store_slug }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Da-me um resumo operacional ${store_slug ? `da loja "${store_slug}"` : "da loja ativa"}: estado geral, encomendas recentes, produtos com stock baixo e pedidos pendentes de aprovacao humana em Autorizacoes MCP.`,
          },
        },
      ],
    })
  )

  server.registerPrompt(
    "preparar_promocao",
    {
      title: "Preparar Promocao",
      description: "Cria promocao respeitando o teto automatico ou abre aprovacao humana.",
      argsSchema: {
        store_slug: z.string().optional(),
        percentagem: z.string(),
        motivo: z.string(),
      },
    },
    ({ store_slug, percentagem, motivo }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Prepara uma promocao de ${percentagem}% para "${motivo}" ${store_slug ? `na loja "${store_slug}"` : "na loja ativa"}. Se ultrapassar o limite automatico da loja, avisa-me para aprovar em Definicoes -> Autorizacoes MCP.`,
          },
        },
      ],
    })
  )

  server.registerPrompt(
    "trocar_loja_e_consultar",
    {
      title: "Trocar Loja e Consultar",
      description: "Muda a loja ativa com seguranca e apresenta o resumo imediato.",
      argsSchema: {
        store_slug: z.string(),
      },
    },
    ({ store_slug }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Muda a loja ativa para "${store_slug}" usando switch_active_store e apresenta de seguida o resumo operacional dessa loja.`,
          },
        },
      ],
    })
  )
}
