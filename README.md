<div align="center">

# 🛍️ MyShop

### Uma loja digital moderna construída com Medusa e Next.js

[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-98.6%25-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Medusa](https://img.shields.io/badge/Medusa-Commerce-4F46E5.svg)](https://medusajs.com)
[![Next.js](https://img.shields.io/badge/Next.js-Storefront-000000.svg?logo=nextdotjs)](https://nextjs.org)

**MyShop** é uma plataforma de e-commerce completa, dividida entre backend comercial e loja virtual, preparada para oferecer uma experiência rápida, segura e escalável.

</div>

## Sobre o projeto

O MyShop utiliza o ecossistema **Medusa** para gerir catálogo, clientes, pedidos, regiões e pagamentos, e o **Next.js** para entregar uma experiência moderna de navegação aos utilizadores.

O projeto foi pensado como uma base produtiva para lojas direct-to-consumer e pode ser adaptado para diferentes mercados, produtos e modelos de pagamento.

## Tenancy por caminho

As lojas usam URLs canónicas no formato `/{tenantSlug}/{countryCode}/...`, por
exemplo `/aurora-cove/dk/products/...`. O `proxy` do Next.js valida o slug,
injeta `x-mystore-tenant` nos pedidos internos e reencaminha o caminho para a
árvore de rotas existente. URLs antigas no formato `/{countryCode}/...` são
redirecionadas para a loja predefinida.

Configure `NEXT_PUBLIC_DEFAULT_MYSTORE_SLUG` e a lista separada por vírgulas
`NEXT_PUBLIC_MYSTORE_TENANTS` no storefront; configure `DEFAULT_MYSTORE_SLUG`
no backend com o mesmo tenant predefinido. Cada loja deve estar ativa e ter um
`sales_channel_id` associado. O catálogo, carrinhos e favoritos usam o canal
de vendas da loja resolvida.

Os cookies e favoritos do navegador são separados por tenant. Cookies globais
antigos de carrinho ou favoritos não são reutilizados, para evitar que uma
sessão de uma loja seja aplicada noutra; os clientes podem ter de iniciar um
novo carrinho e voltar a guardar favoritos após a atualização.

Veja o [relatório técnico de migração](docs/relatorio-migracao-tenancy.md) para
os detalhes de isolamento, SEO, validação e limitações conhecidas.

## Funcionalidades

- Catálogo de produtos com variantes
- Carrinho de compras e códigos promocionais
- Checkout em várias etapas
- Envios e métodos de pagamento configuráveis
- Contas de cliente com histórico de pedidos
- Gestão de moradas
- Transferência de pedidos entre contas
- Suporte a várias regiões e moedas
- Detecção automática de país
- Painel administrativo do Medusa
- Estrutura preparada para agentes de inteligência artificial

## 🧰 Tecnologias

| Área | Tecnologia |
| --- | --- |
| Backend | Medusa.js |
| Loja virtual | Next.js |
| Linguagem | TypeScript |
| Estilos | Tailwind CSS |
| Base de dados | PostgreSQL |
| Gestão do monorepo | pnpm e Turborepo |
| Qualidade de código | ESLint |

## 📁 Estrutura do projeto

```text
MyShop/
├── apps/
│   ├── backend/      # API, painel administrativo e regras comerciais
│   └── storefront/   # Loja virtual desenvolvida com Next.js
├── src/              # Recursos adicionais do monorepo
├── package.json      # Scripts e dependências raiz
├── pnpm-workspace.yaml
└── turbo.json        # Configuração das tarefas do monorepo
