<div align="center">

# MyShop

### Plataforma multi-loja para comércio digital em Angola — construída com Medusa 2.x e Next.js

[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Monorepo-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Medusa](https://img.shields.io/badge/Medusa-2.x-4F46E5.svg)](https://medusajs.com)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000.svg?logo=nextdotjs)](https://nextjs.org)

**MyShop** é uma plataforma de e-commerce multi-tenant pensada para comerciantes e marcas independentes em Angola. Combina uma Landing Page pública na raiz (`/`), lojas independentes por caminho (`/{slug-da-loja}/{país}`), Painel Administrativo com Estúdio de Temas no Medusa e **checkout simplificado via WhatsApp** com alertas em tempo real e conclusão automática de pedidos (**Entregue e Pago**).

</div>

---

## Arquitetura e Rotas Principais

| Rota                               | Função                                                                                                                                        |
| :--------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| `/` e `/lndpage`                   | Landing Page oficial da MyShop Angola (vantagens, simulador de impacto em Kz, planos, FAQ e formulário de adesão).                            |
| `/{slug-da-loja}/{país}`           | Storefront público da loja do comerciante (ex: `/flagship-store/dk`, `/aurora-cove/dk`, `/atelier-nord/dk` ou qualquer loja criada no Admin). |
| `/{slug-inexistente}` ou `/myshop` | Página dedicada **"Esta loja não existe"** (`HTTP 404`) com explicação clara e CTA para regressar à Landing Page (`/`).                       |
| `http://localhost:9000/app`        | Painel Administrativo Medusa com módulo de gestão de lojas, criação/edição de slugs, sincronização e Estúdio de Temas.                        |

### Regras de Tenancy, Slugs e Isolamento

1. **Rota pelo nome da loja**: Ao criar uma loja no Admin Panel, o slug é gerado automaticamente a partir do nome escolhido (sem acentos nem espaços), determinando o endereço canónico `/{slug-da-loja}/{país}`.
2. **Slugs reservados da plataforma**: Identificadores como `myshop`, `mystore`, `lndpage`, `loja-nao-encontrada`, `admin`, `api`, `checkout` e `dashboard` são estritamente reservados e nunca podem ser atribuídos a nenhuma loja.
3. **Isolamento completo por loja**:
   - Cada loja recebe o seu próprio `sales_channel_id` no Medusa, associado automaticamente às Publishable API Keys ativas.
   - Carrinhos (`_mystore_cart_id_{slug}`), listas de favoritos / wishlists (`_myshop_wl_guest_{slug}` e chaves de cache), temas publicados, domínios e encomendas são isolados por tenant com validação fail-closed no backend.
   - Veja os detalhes técnicos históricos em [docs/arquivo/relatorio-migracao-tenancy.md](docs/arquivo/relatorio-migracao-tenancy.md).

---

## Checkout Simplificado via WhatsApp

O suporte a AppyPay foi removido e o checkout direto multi-etapas está temporariamente desativado (`CHECKOUT_MODE=whatsapp` por omissão) para preparar uma versão mais simples no futuro. No fluxo ativo:

1. O cliente preenche apenas os dados básicos de contacto e entrega (nome, telefone/WhatsApp, e-mail opcional, morada/ponto de referência, cidade/município, província e notas opcionais);
2. Ao clicar em **Comprar pelo WhatsApp**, o pedido fica registado no backend (`POST /store/mystore/whatsapp-order`) e gera uma mensagem pronta com os produtos e dados do cliente;
3. O Painel Admin deteta novos pedidos via alertas em tempo real (SSE + polling) e notifica o lojista por WhatsApp/e-mail quando configurado em **Definições → Checkout & WhatsApp**;
4. No detalhe da encomenda, o botão **Concluir Pedido (Entregue e Pago)** executa o fluxo automático e idempotente (`POST /admin/mystore/orders/:id/complete-flow`).

> Veja o estado completo da arquitetura em [docs/arquitetura/arquitetura-e-estado-atual.md](docs/arquitetura/arquitetura-e-estado-atual.md).

---

## Início de Sessão do Admin com Google

O painel (`/app`) usa o provedor Google do Medusa. Para ativar o botão **Continuar com Google**:

1. No Google Cloud Console, criar um **ID de cliente OAuth 2.0 (Aplicação Web)**;
2. Em **URIs de redirecionamento autorizado**, adicionar o URL da página de login do Admin, por exemplo `https://<domínio-do-admin>/app/login?auth_provider=google` (em desenvolvimento: `http://localhost:9000/app/login?auth_provider=google`);
3. Definir as variáveis de ambiente (`.env` na raiz ou `apps/backend/.env`):
   - `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` — credenciais do cliente OAuth;
   - `ADMIN_GOOGLE_ALLOWED_EMAILS` e/ou `ADMIN_GOOGLE_ALLOWED_DOMAINS` — contas autorizadas, separadas por vírgulas.

> O fluxo envia o URL da página de login do Admin como `callback_url`; `GOOGLE_CALLBACK_URL` é apenas o valor de recurso do servidor. Sem uma allowlist preenchida, qualquer tentativa de criar ou associar um utilizador admin através do Google é recusada.

---

## Estrutura do Monorepo

```text
MyShop/
├── apps/
│   ├── backend/          # Medusa 2.x API, Admin Dashboard, módulos `myshop` e `wishlist`, sync e segurança
│   ├── storefront/       # Next.js 16 (App Router), proxy multi-tenant, Theme Engine, carrinho e favoritos
│   └── myshop/           # Pacote da Landing Page (componentes, simulador, planos, FAQ e lógica Angola)
├── docs/
│   ├── README.md         # Índice central da documentação
│   ├── arquitetura/      # Estado vivo da plataforma e fluxos atuais
│   ├── plano-7-dias/     # Operação 7 Dias rumo ao primeiro testador
│   ├── seguranca/        # Registo priorizado de riscos e defesas
│   ├── operacao/         # Ambiente, comandos e runbooks
│   ├── mcp/              # Servidor MCP remoto
│   ├── design/           # Guia visual oficial, tokens CSS/JSON e variantes do logotipo
│   └── arquivo/          # Relatórios históricos preservados
├── .env.example          # Modelo consolidado de variáveis de ambiente na raiz
├── package.json          # Scripts do workspace
├── pnpm-workspace.yaml
└── turbo.json
```

---

## Configuração Rápida

### 1. Variáveis de Ambiente

Copie os modelos de ambiente e preencha com os seus dados locais:

```bash
# Raiz (referência geral)
cp .env.example .env

# Backend Medusa
cp apps/backend/.env.template apps/backend/.env

# Storefront Next.js
cp apps/storefront/.env.template apps/storefront/.env.local
```

> **Modo Mock Automático:** Se `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` estiver vazio no storefront, a aplicação arranca em modo mock em memória com as lojas e produtos de demonstração, útil para testar interface e fluxos sem base de dados ligada.

### 2. Instalar Dependências e Preparar Base de Dados

```bash
# Na raiz (ou usando pnpm se configurado no seu ambiente)
npm install

# Migrações e seed inicial do backend (requer PostgreSQL 15+ ativo em DATABASE_URL)
cd apps/backend
npx medusa db:migrate
npx medusa user -e admin@myshop.ao -p supersecret
```

### 3. Executar em Desenvolvimento

```bash
# Storefront + Landing Page (porta 3000)
npm run dev

# Backend Medusa + Painel Admin (porta 9000 -> /app)
cd apps/backend && npm run dev
```

---

## Funcionalidades Principais

- **Landing Page Comercial (Angola)**: Hero em Kwanza, pilares de migração com checkout via WhatsApp, simulador de impacto interativo, comparativo operacional, planos configuráveis, FAQ pesquisável e formulário de adesão.
- **Multi-Loja Real**: Criação, edição de slug, suspensão/ativação e sincronização automática no Admin Panel com reflexão imediata no storefront.
- **Theme Engine Validado (WCAG AA)**: Temas oficiais (`Obsidian Noir`, `Sky Blue`, `Slate Minimal`), rascunho vs. publicação, histórico com rollback e Estúdio de Temas.
- **Catálogo, Carrinho e Favoritos**: Adição rápida ao carrinho com micro-interação suave, lista de desejos persistente (convidado e cliente autenticado com merge no login), variantes e regiões/moedas.

---

## Documentação Complementar

- **Índice da Documentação**: [docs/README.md](docs/README.md)
- **Estado Atual & Arquitetura**: [docs/arquitetura/arquitetura-e-estado-atual.md](docs/arquitetura/arquitetura-e-estado-atual.md)
- **Operação 7 Dias (Segurança & Robustez)**: [docs/plano-7-dias/README.md](docs/plano-7-dias/README.md)
- **Registo de Segurança**: [docs/seguranca/README.md](docs/seguranca/README.md)
- **Guia de Operação**: [docs/operacao/README.md](docs/operacao/README.md)
- **Tokens de Design & Logotipo**: [docs/design/README.md](docs/design/README.md) e [docs/design/LOGO.md](docs/design/LOGO.md)
- **Pacote da Landing Page**: [apps/myshop/README.md](apps/myshop/README.md)
- **Backend Medusa**: [apps/backend/README.md](apps/backend/README.md)
- **Histórico Multi-Tenant (arquivo)**: [docs/arquivo/relatorio-migracao-tenancy.md](docs/arquivo/relatorio-migracao-tenancy.md)
