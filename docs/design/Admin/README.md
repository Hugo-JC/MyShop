# Guia Oficial de Design — Painel Admin MyShop (Medusa v2)

Este guia define a arquitetura visual, os tokens semânticos, a tipografia, a anatomia de componentes e as regras de navegação das extensões customizadas do **Painel Admin** (`apps/backend/src/admin/`).

> **Separação entre Montra Pública e Back-Office:**
> O sistema de porcelana quente (`#FAF9F7` / `#FFFFFF` / `#F6F6F4`) documentado em `docs/design/README.md` destina-se exclusivamente à **Landing Page (`/lndpage`)** e ao **Tema Base da Montra Pública**.
> Todo o **Painel Admin** deve replicar integralmente o estilo nativo do **Medusa Admin Dashboard** via `@medusajs/ui` e tokens semânticos do `@medusajs/ui-preset`, garantindo coerência total com Pedidos, Produtos e Configurações (incluindo Light Mode e Dark Mode).

Documentos complementares:
- `tokens.md` — Mapeamento direto de tokens semânticos (`bg-ui-*`, `text-ui-*`, `border-ui-*`, `txt-compact-*`) e tabela de migração de cores antigas.

---

## 1. Princípios Visuais do Painel Admin

1. **Superfície Neutra e Precisão Operacional**: O back-office não deve competir visualmente com os produtos ou temas dos comerciantes. Fundos neutros (`bg-ui-bg-subtle` e `bg-ui-bg-base`) mantêm leitura prolongada sem fadiga.
2. **Elevação Única com Bordas Finas**: Em vez de `rounded-3xl` e sombras atmosféricas pesadas, o Medusa Admin utiliza contentores `Container` (`rounded-lg`, `bg-ui-bg-base`, `shadow-elevation-card-rest`) com divisórias finas de `1px` (`divide-y divide-ui-border-base`).
3. **Sem "Cartões dentro de Cartões"**: Evitar caixas arredondadas aninhadas. Separar secções dentro de um mesmo `Container` usando `divide-y` ou tabelas nativas (`Table`).
4. **Light & Dark Mode Automáticos**: Nunca usar cores hexadecimais fixas (`#FAF9F7`, `#1A1C20`, `#1F2937`) na interface do Admin. Apenas o canvas de pré-visualização da loja (dentro do Editor de Temas) renderiza os tokens próprios do tema da montra.
5. **Densidade Funcional com Números Tabulares**: Métricas em Kwanza (AOA), IDs de pedido, pontuações WCAG AA e versões de revisão usam sempre `tabular-nums`.

---

## 2. Sistema de Cores e Tokens Semânticos (Regra 60 · 30 · 10)

### 2.1 Fundos e Contentores (60%)
| Classe `@medusajs/ui` | Papel | Onde aplicar |
| :--- | :--- | :--- |
| `bg-ui-bg-subtle` | Canvas secundário | Fundo de cabeçalhos secundários, áreas de preview e linhas alternadas |
| `bg-ui-bg-base` | Superfície principal | Corpo de `Container`, modais (`FocusModal`), gavetas (`Drawer`) e células |
| `bg-ui-bg-component` | Elemento interativo | Chips de filtro ativos, seletores compactos |
| `bg-ui-bg-field` | Campos de formulário | `Input`, `Select`, `Textarea` |
| `bg-ui-bg-subtle-hover` | Hover neutro | Linhas clicáveis de lista ou tabela |

### 2.2 Tipografia e Bordas (30%)
| Classe `@medusajs/ui` | Papel | Onde aplicar |
| :--- | :--- | :--- |
| `text-ui-fg-base` | Tinta principal | Títulos `Heading`, valores principais e rótulos primários |
| `text-ui-fg-subtle` | Tinta secundária | Subtítulos, descrições curtas e células auxiliares |
| `text-ui-fg-muted` | Metadados discretos | Datas, caminhos de rota, contagens e notas de apoio |
| `text-ui-fg-interactive` | Ação textual | Links de navegação interna e ações secundárias em linha |
| `border-ui-border-base` | Linha estrutural | Divisórias horizontais (`divide-y`), bordas de tabela e grelhas |
| `border-ui-border-interactive` | Foco e seleção | Secção ativa no Editor e anéis `focus-visible` |

### 2.3 Ações e Estados Semânticos (10%)
| Componente / Classe | Uso correto | Regra de acessibilidade |
| :--- | :--- | :--- |
| `<Button variant="primary">` | Ação principal única da página ou barra (ex.: `Aplicar`, `Guardar`) | Máximo 1–2 CTAs primários por vista |
| `<Button variant="secondary">` | Ações de apoio (`Cancelar`, `Guardar Rascunho`, `Sincronizar`) | Usar `size="small"` em barras de ferramentas |
| `<Button variant="danger">` | Ações destrutivas ou suspensão | Confirmar sempre com `usePrompt` |
| `<StatusBadge color="green \| orange \| red \| grey \| blue">` | Estado de loja, validação ou integração | Acompanhado sempre de texto explícito (nunca apenas ponto colorido) |
| `<Badge size="2xsmall \| xsmall \| small">` | Versões, contadores e categorias | Sem "sanduíche de badges" empilhados |
| `<Alert variant="info \| warning \| error \| success">` | Avisos estruturais (ex.: bloqueio `ANATOMY_LOCK`) | Usar com moderação apenas quando há ação ou bloqueio real |

---

## 3. Tipografia e Escala Nativa

O Medusa Admin utiliza a pilha tipográfica configurada pelo Dashboard (`Inter` / sans do sistema) através de componentes e utilitários `@medusajs/ui`:

| Elemento | Componente / Classe | Uso |
| :--- | :--- | :--- |
| **Título de Página** | `<Heading level="h1">` (`h1-core`) | Topo da página ou vista de Configurações |
| **Título de Secção / `Container`** | `<Heading level="h2">` (`h2-core`) | Cabeçalho de cada bloco `Container` |
| **Subtítulo de Bloco** | `<Heading level="h3">` (`h3-core`) | Subsecções internas ou modais |
| **Texto Compacto Destacado** | `txt-compact-small-plus` / `<Text size="small" weight="plus">` | Nomes de loja, cabeçalhos de coluna e rótulos de lista |
| **Corpo Compacto** | `txt-compact-small` / `<Text size="small">` | Descrições, células de tabela e ajuda contextual |
| **Micro-texto / Metadado** | `txt-compact-xsmall` / `<Text size="xsmall">` | Subtítulos de inspetor, timestamps e slugs |
| **Valores e Contadores** | `tabular-nums` (opcional `font-mono` só em slugs/variáveis `.env`) | Preços em Kz, contagens de pedidos e revisões |

**Proibições tipográficas no Admin:**
- Não usar `font-bold` (`700`) em parágrafos ou títulos grandes.
- Não usar `uppercase` agressivo em títulos de cartão ou secções.
- Não escrever blocos longos de texto explicativo no topo das páginas; preferir 1 linha objetiva em `text-ui-fg-subtle`.

---

## 4. Anatomia de Páginas e Componentes

### 4.1 Página Padrão (Menu Principal ou Configurações)
Toda a página customizada segue o fluxo vertical limpo do Medusa (`flex flex-col gap-y-3` ou `gap-y-4`), sem fundo wrapper extra:

```tsx
<div className="flex flex-col gap-y-3">
  <Container className="divide-y p-0">
    <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
      <div>
        <Heading level="h1">Título da Página</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Descrição objetiva de uma linha.
        </Text>
      </div>
      <div className="flex items-center gap-2">
        <Button size="small" variant="secondary">Ação Secundária</Button>
        <Button size="small" variant="primary">Ação Principal</Button>
      </div>
    </div>
    <div className="px-6 py-4">
      {/* Conteúdo principal ou Table */}
    </div>
  </Container>
</div>
```

### 4.2 Listas Tabulares e KPIs
- **KPIs**: Dispostos em grelha dividida por bordas finas (`grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-ui-border-base`) dentro de um único `Container`, em vez de 4 cartões separados com sombras.
- **Tabelas**: Utilizar sempre `<Table>` nativa do `@medusajs/ui` para lojas, pedidos recentes, histórico de publicações e integrações.
- **Estados obrigatórios**: Cada vista assíncrona deve tratar carregamento, estado vazio com ação clara e erro recuperável.

### 4.3 Overlays e Confirmações
- **Edição rápida / Histórico**: `<Drawer>` lateral para listas de revisões e rollback.
- **Criação / Pré-visualização alargada**: `<FocusModal>` para formulários completos (Nova Loja) e pré-visualização em ecrã inteiro de temas do catálogo.
- **Ações críticas (Suspender loja, Restaurar tema)**: `usePrompt()` nativo antes da mutação.
- **Feedback**: `toast.success`, `toast.warning`, `toast.error` diretamente (sem montar outro `<Toaster />`).

---

## 5. Arquitetura de Informação e Regras de Navegação

Para manter o menu do comerciante limpo e previsível, toda a funcionalidade nova deve responder a esta matriz antes de escolher onde vive:

| Local no Admin | O que pertence aqui | Exemplos no MyShop |
| :--- | :--- | :--- |
| **Menu Lateral Principal** (`src/admin/routes/<slug>/page.tsx`) | Operações diárias do comerciante e personalização da montra | `Painel MyShop` (resumo), `Temas` (Editor Visual + Catálogo) |
| **Configurações / Settings** (`src/admin/routes/settings/<slug>/page.tsx`) | Provisionamento multi-tenant, domínios, chaves, webhooks, infra e reindexação técnica | `Lojas Multi-Tenant`, `Integrações & Infra` |
| **Widgets de Detalhe** (`src/admin/widgets/*.tsx` em `*.details.*`) | Ações contextuais ligadas diretamente ao registo aberto | `order.details.after` (WhatsApp & Resend do pedido) |
| **Proibido (`*.list.before` / `*.list.after`)** | **Nunca** injetar banners promocionais ou informativos no topo das listas nativas de Produtos ou Pedidos | Banners de B2 e AppyPay removidos das listas |

### Regras específicas do Editor de Temas (`/themes`)
1. **Sem gestão técnica de tenants na barra do Editor**: Criar, editar domínios, suspender ou sincronizar lojas vive em **Configurações → Lojas Multi-Tenant**; o Editor mantém apenas um seletor compacto de loja ativa.
2. **Catálogo integrado**: A escolha/aplicação de novos temas e a personalização visual coabitam em **Temas** através de `<Tabs>` nativas (`Editor Visual` | `Catálogo de Temas`).
3. **Upload inline no contexto**: Carregamentos de imagem (Logótipo, Hero, Editorial) ficam dentro da respetiva secção no inspetor lateral, sem aba separada com nome técnico de fornecedor.
4. **Respeito ao Canvas da Loja**: Apenas o interior do `ThemePreviewCanvas` usa os tokens do tema editado (`settings.tokens.*`); toda a moldura do editor, barra superior e inspetor lateral usam estritamente tokens `@medusajs/ui`.
