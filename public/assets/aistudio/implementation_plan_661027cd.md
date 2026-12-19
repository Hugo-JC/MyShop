# Plano de Arquitetura e Implementação — Painel Admin MedusaJS (Estilo Shopify Admin)

Arquitetura técnica e plano de execução incremental para construir um painel administrativo standalone em React conectado diretamente à Admin API do MedusaJS (`@medusajs/js-sdk`), unificando a linguagem visual limpa das 89 referências do Shopify Admin com suporte nativo a Português (PT), Kwanza (`AOA / Kz`) e multi-moeda.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> As decisões abaixo foram validadas na fase de alinhamento e governam toda a arquitetura da Fase 1 e a separação de escopo para a Fase 2+.

- **Arquitetura de Entrega Confirmada**: Aplicação **Admin Standalone** no monorepo comunicando via REST Admin API (`/admin/*` e `/auth/user/emailpass`) com `@medusajs/js-sdk`, substituindo 100% da interface nativa do dashboard sem limitações de injeção de widgets.
- **Escopo da Fase 1 Confirmado**: Operação core completa de ponta a ponta (Auth, Início, Pedidos, Rascunhos, Produtos, Coleções, Estoque, Clientes, Promoções/Descontos, Mercados/Regiões, Análises operacionais e Definições + endpoints customizados `myshop`/`mystore`). **Editor Visual de Temas (Horizon)** e **Mapa Live View** ficam estruturados na navegação mas adiados para a Fase 2+.
- **Direção Visual Confirmada**: **Sidebar escura fixa** (`#1A1A1A`) acoplada a uma **área de trabalho clara** (`#F1F1F1` / `#FFFFFF`) com elevação única e cantos internos suaves (efeito *inset sheet* do Shopify Admin).
- **Idioma e Padrão Regional Confirmados**: Interface 100% em **Português (PT)** com formatação monetária tabular nativa para **Kwanza (`Kz` / `AOA`)** e suporte multi-moeda via Regiões do Medusa.

---

### 1. Overview & Core Concept

- **O que faz**: Fornece um back-office completo de e-commerce e gestão multi-loja sobre o motor MedusaJS v2, cobrindo ciclo de encomendas, catálogo, inventário multi-local, clientes, promoções, mercados/regiões, métricas operacionais e configurações de sistema/tenant.
- **Público-alvo**: Comerciantes e operadores de loja (especialmente no contexto MyShop Angola) que precisam de alta legibilidade, criação rápida de produtos/descontos e leitura financeira sem fricção.
- **Valor principal**: Elimina a rigidez visual do painel padrão e entrega densidade de informação calibrada, formulários em 2 colunas com resumo em tempo real e pesquisa/filtragem instantânea por teclado (`Ctrl+K`).

---

### 2. Auditoria e Agrupamento das 89 Imagens de Referência

Todas as 89 capturas foram analisadas e consolidadas em **9 grupos funcionais** e **6 regras transversais de design**:

#### Grupos Identificados

1. **Shell Global, Sidebar Escura & Command Bar (`Ctrl+K`)**
   - Rail lateral escuro (~240px) com campo de pesquisa global no topo (`Ctrl+K`), grupos hierárquicos com subitens expandidos sob o item ativo (`Pedidos → Rascunhos`, `Produtos → Coleções / Estoque / Pedidos de compra`, `Mercados → Catálogos`, `Análises → Relatórios / Live View`), secção `Canais de vendas` e rodapé fixo (`Configurações`, seletor/badge da loja ativa e notificações).
   - Efeito visual signature: a área de conteúdo branca/neutra tem canto superior esquerdo arredondado (`12px–16px`), criando uma folha encaixada dentro da moldura escura.
2. **Auth, Boas-Vindas & Seletor de Lojas**
   - Ecrãs centrados sobre fundo escuro profundo (`#080D0E`), cartão branco único (`rounded-2xl`) de alto contraste com formulário limpo, foco bem marcado nos inputs e dropdown de conta no canto superior direito.
3. **Início (Hub Operacional & Checklist)**
   - Saudação clara seguida por cartões horizontais de ativação em grelha de 3 colunas com ilustrações limpas, texto de apoio de 2 linhas e 1 CTA secundário discreto por cartão.
4. **Listagens, Tabelas & Barra de Filtros Avançada (`Pedidos`, `Produtos`, `Coleções`, `Estoque`, `Clientes`, `Descontos`, `Mercados`, `Catálogos`)**
   - Cabeçalho limpo: ícone + título `h1` à esquerda; ações secundárias (`Exportar`, `Importar`) e exatamente 1 botão primário sólido preto (`+ Produto`, `+ Desconto`) à direita.
   - Barra de vista dentro do cartão da tabela: separadores de vista (`Todos`, `Ativos`, `Rascunhos`) à esquerda e botões de pesquisa/filtro/ordenação à direita. Ao pesquisar, revela input inline + popover de atributos filtráveis navegáveis por teclado (`Enter`).
5. **Páginas de Criação e Detalhe em 2 Colunas (`Adicionar Produto`, `Coleção`, `Cliente`, `Desconto`, `Pedido de Compra`, `Mercado`, `Catálogo`)**
   - Barra contextual no topo (`←` circular + breadcrumb com ícone).
   - Grelha assimétrica **2/3 + 1/3**: coluna principal à esquerda para mídia, editor rich-text, variantes, preços (prefixo `Kz`, comparação, custo, tributos), estoque, logística e pré-visualização SEO com contadores de caracteres; coluna lateral à direita para estado (`Ativo` / `Rascunho`), canais de venda, organização/taxonomia e **cartão de resumo vivo** (ex.: resumo de regras no criador de descontos ou totais no pedido de compra).
6. **Modais de Seleção Intermédia & Drawers**
   - Padrão observado em *Criar desconto*: modal limpo de seleção de tipo em lista vertical clicável (título, subtítulo de 1 linha e seta `>`) antes de abrir o formulário específico.
7. **Dashboards, Crescimento & Análises**
   - Barra superior de filtros (`Hoje`, comparativo de datas, moeda `AOA Kz`).
   - Faixa superior de KPIs compactos com mini gráficos de linha (*sparklines*) e números tabulares grandes.
   - Grelha Bento com gráfico temporal principal (atual vs período anterior tracejado) ao lado de tabela de detalhamento contabilístico (`Vendas brutas → Descontos → Estornos → Vendas líquidas → Frete → Tributos → Total`) e cartões de funil de conversão.
8. **Configurações (Shell Secundário)**
   - Substituição contextual da sidebar mantendo o cabeçalho `← Configurações`, campo de pesquisa de definições e lista categorizada (`Geral`, `Usuários`, `Pagamentos`, `Checkout`, `Frete e entrega`, `Tributos`, `Locais`, `Mercados`, `Domínios`, `Metacampos`).
9. **Ecossistema Storefront: Loja Virtual, Theme Store, Editor Horizon & Live View**
   - Inclui o editor visual de 3 painéis (árvore de blocos, canvas interativo e inspetor com sliders/pickers), catálogo de temas e globo 3D/hexagonal em tempo real. *(Separados para Fase 2+ conforme decisão do utilizador).*

#### Regras Transversais Extraídas das Imagens

- **Densidade e Ritmo**: Contentores brancos sobre fundo `#F1F1F1` separados por `16px` (`gap-4`), preenchimento interno de `16px–20px` e divisórias horizontais de `1px` (`#EBEBEB`) em vez de aninhar cartões com sombras dentro de cartões.
- **Tipografia & Alinhamento Numérico**: Hierarquia limpa (`20px` `h1` da página, `14px` títulos de secção, `13px` corpo/tabelas, `12px` metadados). Todos os valores em `Kz`, quantidades, contadores e datas usam `tabular-nums`.
- **Bordas e Elevação**: Elevação única de cartão (`border: 1px solid #E3E3E3` combinada com sombra sutil `0 1px 2px rgba(0,0,0,0.04)`). Botões e controlos com `rounded-lg` (`8px`) ou `rounded-md` (`6px`); botões primários escuros (`#1A1A1A` / `#303030`) para ações principais.
- **Zero Ruído Decorativo**: Metadados estáticos (contagens, timestamps, sub-rótulos) apresentados como texto limpo com separadores `·`; estados semânticos (Pago, Pendente, Ativo, Rascunho) sempre com texto explícito acompanhado de cor contida.

---

### 3. Matriz de Decisão (Fase 1 vs. Futuro)

| Padrão / Módulo (das 89 Imagens) | Classificação | Mapeamento MedusaJS & Justificação |
| :--- | :--- | :--- |
| **App Shell (Sidebar Escura + Sheet Claro + `Ctrl+K`)** | **Implementar Já (Fase 1)** | Base estrutural de toda a navegação e pesquisa rápida global entre pedidos, produtos e clientes. |
| **Auth / Login Admin & Perfil de Operador** | **Implementar Já (Fase 1)** | Essencial para sessão segura via `/auth/user/emailpass` (JWT/cookie) e logout/troca de loja. |
| **Início (Resumo Operacional + Checklist de Ativação)** | **Implementar Já (Fase 1)** | Ponto de entrada único ligando métricas reais (`/admin/mystore/overview`) aos fluxos de criar produto, configurar pagamentos e regiões. |
| **Pedidos & Pedidos em Rascunho (`Draft Orders`)** | **Implementar Já (Fase 1)** | Rotas core do Medusa (`/admin/orders`, `/admin/draft-orders`): listagem, filtros, detalhe, captura de pagamento, fulfillment e envio manual. |
| **Produtos & Coleções & Categorias** | **Implementar Já (Fase 1)** | Rotas `/admin/products`, `/admin/collections`, `/admin/product-categories`: editor 2 colunas, upload S3/B2, variantes/opções, preços multi-moeda (`AOA`) e SEO. |
| **Estoque & Locais de Stock (`Inventory`)** | **Implementar Já (Fase 1)** | Rotas `/admin/inventory-items`, `/admin/stock-locations`: controlo de quantidades disponíveis/reservadas e barra de filtros avançada. |
| **Clientes & Grupos de Clientes** | **Implementar Já (Fase 1)** | Rotas `/admin/customers`, `/admin/customer-groups`: ficha de cliente, endereços, histórico de pedidos e notas internas. |
| **Descontos / Promoções (`Promotions & Campaigns`)** | **Implementar Já (Fase 1)** | Rotas `/admin/promotions`, `/admin/campaigns`: modal de seleção de tipo (Produto, Compre X Leve Y, Pedido, Frete Grátis) + resumo vivo lateral. |
| **Mercados & Regiões / Listas de Preços** | **Implementar Já (Fase 1)** | Rotas `/admin/regions`, `/admin/price-lists`, `/admin/sales-channels`: adaptação direta do conceito "Mercados/Catálogos" para moedas, impostos e canais Medusa. |
| **Análises Operacionais (KPIs + Detalhamento)** | **Implementar Já (Fase 1)** | Dashboard financeiro baseado em dados reais de encomendas do Medusa (`/admin/orders` + `/admin/mystore/overview`), sem métricas inventadas. |
| **Configurações (Shell Secundário Completo)** | **Implementar Já (Fase 1)** | Cobre 100% das definições nativas Medusa: Loja, Utilizadores/Equipa, Regiões, Impostos, Envio/Frete, Chaves API, Webhooks e Definições MyShop/MyStore (`/admin/mystore/*`, `/admin/myshop/*`). |
| **Editor Visual de Temas (Horizon WYSIWYG)** | **Futuro (Fase 2+)** | Decisão confirmada. Complexidade alta de canvas/iframe; será acoplado depois sobre `/admin/mystore/themes`. |
| **Loja Virtual & Theme Store / Presets** | **Futuro (Fase 2+)** | Depende do Editor Visual; na Fase 1 mantém-se apenas gestão básica/link de pré-visualização da loja. |
| **Live View (Globo 3D/Hexagonal Tempo Real)** | **Futuro (Fase 2+)** | Decisão confirmada. Requer pipeline WebSocket/telemetria em tempo real; não bloqueia operação diária. |
| **Assistente AI Flutuante ("Sidekick")** | **Futuro (Fase 2+)** | Não solicitado no fluxo core e evitado na Fase 1 para manter zero poluição visual. |
| **Pedidos de Compra (`Purchase Orders`) & Transferências** | **Futuro (Fase 2+)** | O Medusa core não possui entidade nativa de `Purchase Order` de fornecedor; exigiria módulo customizado no backend. |
| **Implementações (A/B Testing & Agendamento) e Metaobjetos UI** | **Futuro (Fase 2+)** | Funcionalidades avançadas de CMS/experimentos; na Fase 1 os metadados chave-valor do Medusa atendem à necessidade nos detalhes de produto/coleção. |

---

### 4. Stack Técnica, Design System e Arquitetura de Componentes

#### A. Stack Restante Decidida e Justificada

| Camada | Tecnologia Escolhida | Justificação Pragmática |
| :--- | :--- | :--- |
| **Runtime & Build** | **React 19 + TypeScript + Vite** | HMR instantâneo, tree-shaking agressivo e zero overhead de SSR para um painel SPA autenticado dentro do workspace (`apps/admin`). |
| **Roteamento** | **React Router v7** (ou TanStack Router) | Alinhado com a stack do ecossistema Medusa (`react-router-dom` já presente), suportando layouts aninhados (Main Shell vs Settings Shell) e code-splitting por rota (`React.lazy`). |
| **Data Fetching & Cache** | **TanStack Query v5 + `@medusajs/js-sdk`** | Cache inteligente, invalidação granular após mutações (ex.: capturar pagamento atualiza lista e detalhe), prefetch no hover e gestão nativa de loading/error. |
| **Tabelas de Alta Densidade** | **TanStack Table v8** | Headless (zero CSS acoplado), ordenação, seleção em massa com checkboxes, visibilidade de colunas e paginação server-side com re-renderizações mínimas. |
| **Formulários & Validação** | **React Hook Form + Zod** | Formulários extensos (como *Adicionar Produto* com variantes e preços) sem re-renderizar a árvore toda a cada tecla; validação tipada partilhada com schemas Medusa. |
| **Estilização** | **Tailwind CSS v4** (`@import "tailwindcss";`) | Bundle CSS mínimo em produção, tokens CSS nativos (`@theme`) compatíveis com `shadcn/ui` e utilitários do `@medusajs/ui-preset`. |
| **Gráficos Analíticos** | **Recharts** (ou **SVG leve + hooks**) | Para os 3 gráficos essenciais da Fase 1 (série temporal com comparação tracejada e sparklines), Recharts com lazy-loading mantém o bundle principal leve e responsivo. |
| **Micro-interações & Toasts** | **Motion (`framer-motion` leve) + `sonner`** | Transições compositor-only (`<= 180ms`, `opacity`/`transform`) para drawers/popovers e toasts não intrusivos no fundo/topo idênticos ao feedback `"Alterações salvas"`. |

> [!NOTE]
> **Por que não usar Next.js para o Admin?** O Admin é uma consola operacional 100% autenticada e interativa (client-side). Vite + React Router entrega build ~4x mais rápido, zero complexidade de Server Components vs SDK auth cookies, e integração limpa no workspace.

#### B. Design Tokens (Estilo Shopify Admin: Sidebar Escura + Workspace Claro)

- **Superfícies & Atmosfera (60%)**
  - `--admin-rail-bg`: `#1A1A1A` (Sidebar escura fixa)
  - `--admin-rail-surface`: `#262626` (Campo de busca `Ctrl+K` e hover no menu)
  - `--admin-rail-active`: `#303030` (Item ativo na sidebar)
  - `--admin-canvas`: `#F1F1F1` (Fundo da área de trabalho clara)
  - `--admin-surface`: `#FFFFFF` (Cartões, tabelas, formulários e modais)
  - `--admin-surface-subtle`: `#F7F7F7` (Cabeçalhos de tabela e linhas alternadas)
- **Tipografia & Bordas (30%)**
  - **Display & UI**: `Plus Jakarta Sans` (400 Regular, 500 Medium, 600 SemiBold) — limpa, geométrica e altamente legível a `13px–14px`.
  - **Dados, Preços (`Kz`) & IDs**: `JetBrains Mono` / `tabular-nums` para alinhamento vertical perfeito em colunas financeiras e SKUs.
  - `--admin-fg-base`: `#303030` (Texto principal) · `--admin-fg-subtle`: `#616161` · `--admin-fg-muted`: `#8A8A8A`
  - `--admin-fg-rail`: `#E3E3E3` / `#A3A3A3` (Texto na sidebar escura com compensação óptica)
  - `--admin-border`: `#E3E3E3` · `--admin-border-subtle`: `#EBEBEB`
- **Ações & Semântica (10%)**
  - `--admin-action-primary`: `#1A1A1A` (hover `#303030`, texto `#FFFFFF`)
  - `--admin-interactive`: `#005BD3` (Foco, links contextuais, anéis `focus-visible`)
  - **Estados com texto obrigatório**: Pago/Ativo (`#CDFEE1` bg / `#0C5132` fg), Pendente/Aviso (`#FFE5A0` bg / `#594300` fg), Rascunho/Neutro (`#EBEBEB` bg / `#4A4A4A` fg), Erro/Cancelado (`#FEE8E7` bg / `#8E1F0B` fg).
- **Raios & Elevação**
  - Sheet principal: `rounded-tl-xl` (`12px`) · Cartões: `rounded-xl` (`12px`) · Controlos/Inputs/Botões: `rounded-lg` (`8px`) · Sombra única de repouso: `0 1px 2px 0 rgba(0, 0, 0, 0.05)` + borda `1px solid #E3E3E3`.

#### C. Regra de Governança: `shadcn/ui` vs. `@medusajs/ui` e `lucide-react` vs. `@medusajs/icons`

Para evitar conflitos de CSS, sobreposição de portals (`z-index`) e inconsistência visual, aplica-se uma fronteira estrita:

1. **Quando usar `shadcn/ui` (Primitivos de Estrutura e Layout — ~80% da UI)**
   - **Camada de Shell & Composição**: `Dialog`, `Sheet` (drawers), `Command` (`Ctrl+K` palette), `Popover`, `DropdownMenu`, `Select`, `Tabs`, `Tooltip`, `Switch`, `Checkbox`, `RadioGroup`, `Calendar` + `DatePicker`, `Skeleton`, `Breadcrumb`.
   - **Porquê**: Totalmente personalizáveis via Tailwind CSS no código-fonte local, garantindo fidelidade absoluta às proporções, bordas (`8px`/`12px`) e cores das capturas do Shopify sem depender de temas rígidos de biblioteca externa.
2. **Quando usar `@medusajs/ui` (Utilitários & Semântica de Domínio Medusa — ~20% da UI)**
   - **Primitivos de Domínio e Helpers**: `Prompt` (`usePrompt` para confirmações destrutivas), `Copy` (copiar IDs de pedido, chaves API e códigos de desconto com feedback inline), `Kbd` (atalhos na Command Palette), `CodeBlock` (visualização de payloads/webhooks em Configurações) e utilitários de tipografia/tokens quando necessários.
   - **Regra anti-conflito**: Nunca misturar `Dialog` do `@medusajs/ui` com `Dialog` do `shadcn/ui` na mesma árvore, nem montar dois `<Toaster />` (usar apenas `sonner` estilizado com a barra escura centralizada/inferior do Shopify).
3. **Quando usar `lucide-react` vs. `@medusajs/icons`**
   - **`lucide-react` (Padrão Geral — 90% dos ícones)**: Toda a navegação da sidebar, setas, filtros, ordenação, ações de formulário, toolbar rich-text, estados vazios e botões (`strokeWidth={1.75}`, `16px` em botões/inputs, `18px` na sidebar). Garante uniformidade geométrica idêntica à do Shopify Polaris/Admin.
   - **`@medusajs/icons` (Ícones Específicos de E-commerce/Medusa — 10%)**: Reservado para conceitos exclusivos do ecossistema Medusa onde o ícone semântico agrega clareza (ex.: `Medusa`, `Buildings`, `Cash`, `ReceiptPercent`, `Tag` ou badges de provedores/canais quando não houver equivalente direto no Lucide), sempre normalizados para `16px` (`w-4 h-4`).

#### D. Arquitetura Visual e Componentes Base Reutilizáveis

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ ADMIN SHELL (Standalone SPA)                                                │
│ ┌─────────────────┬───────────────────────────────────────────────────────┐ │
│ │ DARK RAIL       │ LIGHT WORKSPACE SHEET (rounded-tl-xl, bg #F1F1F1)     │ │
│ │ (#1A1A1A, 240px)│ ┌───────────────────────────────────────────────────┐ │ │
│ │                 │ │ PageHeader (BackBtn · Breadcrumb · Title · CTAs)  │ │ │
│ │ [Ctrl+K Search] │ ├───────────────────────────────────────────────────┤ │ │
│ │                 │ │                                                   │ │ │
│ │ • Início        │ │  [Modo Lista]     ResourceCard > FilterBar        │ │ │
│ │ • Pedidos       │ │                   + DataTable (TanStack Table)    │ │ │
│ │   └ Rascunhos   │ │                   + EmptyState / Skeleton         │ │ │
│ │ • Produtos      │ │                                                   │ │ │
│ │   ├ Coleções    │ │  [Modo Detalhe]   TwoColumnLayout (2/3 + 1/3)     │ │ │
│ │   └ Estoque     │ │                   ├ Main: ResourceCards + Forms   │ │ │
│ │ • Clientes      │ │                   └ Aside: Status + SummaryCard   │ │ │
│ │ • Descontos     │ │                                                   │ │ │
│ │ • Mercados      │ │  [Modo Settings]  SettingsSidebar + SettingsPanel │ │ │
│ │ • Análises      │ └───────────────────────────────────────────────────┘ │ │
│ │                 │                                                       │ │
│ │ [Configurações] │  Overlays: CommandPalette · SelectionModal · Drawer   │ │
│ └─────────────────┴───────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Blocos Base Reutilizáveis (Construídos Antes dos Módulos de Negócio):**
- **`AppShell` & `SidebarRail`**: Layout responsivo com colapso em mobile (`Sheet`), troca suave entre navegação principal e `SettingsRail` secundário, e seletor de loja MyShop.
- **`CommandPalette` (`Ctrl+K`)**: Pesquisa unificada em rotas, produtos, pedidos e clientes via `@medusajs/js-sdk`.
- **`PageHeader`**: Suporta modo lista (ícone + título + ações secundárias + 1 CTA primário) e modo detalhe (`←` voltar + breadcrumb + badge de estado + barra contextual de alterações não guardadas).
- **`ResourceCard`**: Contentor branco único (`12px` radius, borda `1px`, divisórias internas `divide-y`), com slot opcional de ação no canto superior direito.
- **`DataTable` + `FilterBar` + `EmptyState`**: Tabela headless TanStack com seleção múltipla, abas de vista (`Todos`, `Ativos`, etc.), barra de pesquisa expansível, popover de filtros por atributo e estado vazio com ilustração SVG limpa e CTA.
- **`StatusBadge` & `MoneyDisplay`**: Badges acessíveis (nunca só cor) e formatador de moeda tabular (`Intl.NumberFormat('pt-AO', { style: 'currency', currency })`) com suporte automático a divisão por `100` / unidades menores conforme padrão Medusa v2.
- **`RichTextEditor` & `MediaDropzone`**: Editor leve (bold/italic/listas/links) e gestor de upload integrado com o endpoint de uploads do backend (`S3/Backblaze B2`).

---

### 5. Technical Architecture & Data Strategy

```text
┌───────────────────────────┐        HTTP / Bearer / Cookie        ┌──────────────────────────┐
│  apps/admin (Vite + SPA)  │ ───────────────────────────────────► │  apps/backend (Medusa v2)│
│                           │                                      │                          │
│  • AuthProvider (JWT)     │   /auth/user/emailpass               │  • Core Admin API        │
│  • QueryClient (TanStack) │   /admin/orders, /admin/products     │    (/admin/*)            │
│  • Medusa SDK Singleton   │   /admin/customers, /admin/promotions│  • Custom MyShop/MyStore │
│  • Store/Region Context   │   /admin/mystore/*, /admin/myshop/*  │    (/admin/mystore/*)    │
└───────────────────────────┘                                      └──────────────────────────┘
```

- **Autenticação & CORS**: O backend (`medusa-config.ts`) usa `ADMIN_CORS` e `AUTH_CORS` além do `originGuardMiddleware`. A app standalone configurará `VITE_MEDUSA_BACKEND_URL` (com proxy em dev para evitar fricção de cookies/CORS) e armazenará o token JWT via `@medusajs/js-sdk` (`auth: { type: "jwt" }`).
- **Normalização Monetária**: O Medusa v2 armazena valores em unidades decimais padrão (ou conforme moeda configurada); um helper central (`formatMoney(amount, currencyCode)`) garantirá formatação consistente em `AOA` (`Kz`), `EUR` e `USD`.
- **Estado de Formulários & Alterações Não Guardadas**: Barra superior contextual estilo Shopify ("Alterações não salvas" + `Descartar` / `Guardar`) ligada ao `isDirty` do React Hook Form.

---

### 6. Roteiro de Execução Passo a Passo (Checklist da Fase 1)

#### Etapa 1 — Setup do App Standalone, Tokens & Integração SDK
- Criar a aplicação `apps/admin` no workspace (Vite + React + TypeScript + Tailwind CSS v4), configurar `ADMIN_CORS`/`AUTH_CORS` no `.env` de dev e instanciar o cliente `@medusajs/js-sdk` + `QueryClientProvider` + `sonner`.
- Configurar fontes (`Plus Jakarta Sans` + `JetBrains Mono`), variáveis CSS da sidebar escura + workspace claro e componentes `shadcn/ui` base.
- **Critério de pronto e sem bugs**: App arranca na porta configurada sem erros de consola, login contra `/auth/user/emailpass` autentica um utilizador admin real e redireciona para o shell autenticado; logout limpa sessão e protege rotas privadas.

#### Etapa 2 — App Shell, Sidebar Escura, Settings Shell & `Ctrl+K`
- Implementar `AppShell`, `SidebarRail` com submenus contextuais, `SettingsRail` secundário, responsividade mobile (`Sheet`) e `CommandPalette` (`Ctrl+K`) consultando pedidos/produtos/clientes.
- **Critério de pronto e sem bugs**: Navegação fluida entre todas as rotas sem recarregar a página, estado ativo sincronizado com URL, troca para Modo Configurações com botão `← Configurações` funcional e atalho `Ctrl+K` abre/fecha e navega via teclado.

#### Etapa 3 — Biblioteca de Componentes Genéricos de UI
- Construir `PageHeader`, `ResourceCard`, `DataTable` (TanStack Table com paginação, ordenação e seleção), `FilterBar` (abas + popover de filtros), `EmptyState`, `StatusBadge`, `MoneyDisplay` e `ConfirmPrompt` (`usePrompt`).
- **Critério de pronto e sem bugs**: Todos os estados (loading skeleton, lista populada, lista filtrada sem resultados, estado vazio inicial e erro recuperável) renderizam sem overflow em `1440px` e `375px`.

#### Etapa 4 — Início (Hub) & Módulo de Produtos, Coleções e Estoque
- Implementar **Início** (saudação, checklist de ativação ligado ao estado real da loja e resumo rápido via `/admin/mystore/overview`).
- Implementar **Produtos** (lista com abas Ativo/Rascunho, formulário 2 colunas completo com upload para `/admin/uploads`, opções/variantes dinâmicas, preços `Kz`/multi-moeda, categorias e SEO), **Coleções** e **Estoque** (ajuste de stock por localização).
- **Critério de pronto e sem bugs**: Criar, editar, duplicar, filtrar e arquivar um produto com variantes e imagem real persiste na PostgreSQL via Medusa API e reflete imediatamente na lista e no storefront.

#### Etapa 5 — Módulo de Pedidos, Rascunhos e Clientes
- Implementar **Pedidos** (tabela com estado de pagamento e fulfillment em `StatusBadge`, detalhe em 2 colunas com timeline de eventos, captura/reembolso de pagamento, criação de envio/fulfillment e widget contextual WhatsApp/Resend se aplicável).
- Implementar **Rascunhos** (criar encomenda manual, selecionar cliente/itens e converter em pedido).
- Implementar **Clientes** e **Grupos/Segmentos** (listagem, criação 2 colunas com telefone `+244` e morada padrão, histórico de pedidos e notas).
- **Critério de pronto e sem bugs**: Fluxo completo de criar rascunho → completar pedido → capturar pagamento → marcar envio executa sem erros HTTP 4xx/5xx e atualiza totais em `Kz`.

#### Etapa 6 — Descontos, Mercados (Regiões/Canais) & Análises
- Implementar **Descontos** (listagem + modal de 4 tipos + formulário em 2 colunas com resumo vivo lateral ligado a `/admin/promotions`).
- Implementar **Mercados & Catálogos** mapeados para `/admin/regions`, `/admin/sales-channels` e `/admin/price-lists`.
- Implementar **Análises** (filtros por intervalo de datas e moeda, KPIs com sparklines e detalhamento financeiro calculados sobre encomendas reais).
- **Critério de pronto e sem bugs**: Código promocional criado funciona no cálculo de desconto, regiões/moedas listam corretamente e gráficos de análise respondem à mudança de período sem valores fictícios.

#### Etapa 7 — Configurações Completas & Integrações MyShop/MyStore
- Implementar secções de **Configurações** (`Geral/Loja`, `Utilizadores`, `Pagamentos / AppyPay`, `Frete e Entrega`, `Tributos`, `Locais`, `Chaves API`, `Lojas Multi-Tenant /admin/myshop/stores` e `Integrações /admin/mystore/integrations`).
- **Critério de pronto e sem bugs**: Todas as rotas de configuração carregam, validam formulários com Zod, guardam alterações com toast de confirmação e bloqueiam ações destrutivas com confirmação explícita.

#### Etapa 8 — QA, Acessibilidade, Performance & Verificação End-to-End
- Executar `lint` e `build` de produção (`vite build`), auditar contrastes WCAG AA, navegação por teclado, remoção de `console.error`/warnings de hidratação ou CORS, e validar responsividade desktop/tablet/mobile.
- **Critério de pronto e sem bugs**: Zero erros de TypeScript/ESLint, build de produção limpo e todos os fluxos CRUD core (Produtos, Pedidos, Clientes, Descontos, Definições) testados de ponta a ponta contra o backend Medusa em execução.
