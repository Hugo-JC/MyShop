# Referência Rápida de Tokens — Painel Admin

Tabela prática para converter estilos legados da Landing Page/Montra para os tokens nativos do Medusa Admin (`@medusajs/ui`).

---

## 1. Tabela de Migração (Antes → Depois)

| Estilo Antigo (Proibido no Admin) | Substituto Nativo `@medusajs/ui` | Notas |
| :--- | :--- | :--- |
| `bg-[#FAF9F7]` (wrapper da página) | Remover fundo externo (usar apenas fluxo `flex flex-col gap-y-3`) | O shell do Dashboard já fornece o canvas correto em Light/Dark |
| `rounded-3xl border-0 bg-white shadow-[0_4px_30px_-10px_...]` | `<Container className="divide-y p-0">` | Já aplica `rounded-lg bg-ui-bg-base shadow-elevation-card-rest` |
| `rounded-2xl bg-[#F6F6F4] p-5` (cartão aninhado) | Secção em `divide-y`, `bg-ui-bg-subtle`, ou célula de `<Table>` | Evita caixas dentro de caixas |
| `text-[#1A1C20]` | `text-ui-fg-base` | Mantém contraste automático no Dark Mode |
| `text-[#5A606D]` / `text-[#6B7280]` | `text-ui-fg-subtle` / `text-ui-fg-muted` | Hierarquia secundária e metadados |
| `text-[#2563EB]` | `text-ui-fg-interactive hover:text-ui-fg-interactive-hover` | Links e ações textuais |
| `bg-[#1F2937] text-white hover:bg-[#111827] rounded-xl` | `<Button variant="primary" size="small">` | Botão primário padrão do Medusa |
| `variant="secondary" className="rounded-xl"` | `<Button variant="secondary" size="small">` | Não sobrescrever `rounded-*` nos botões |
| Badge manual `bg-[#ECFDF5] text-[#059669]` | `<StatusBadge color="green">` ou `<Badge color="green">` | Consistência de tag semântica e acessibilidade |
| Border manual `border-[#EAEAE6]` / `border-[#F1F1EE]` | `border-ui-border-base` / `divide-ui-border-base` | Alinhado ao tema do Dashboard |

---

## 2. Classes Utilitárias Mais Usadas

### Tipografia
- `h1-core` / `<Heading level="h1">` — Título principal da página
- `h2-core` / `<Heading level="h2">` — Cabeçalho de `Container`
- `txt-compact-small-plus` — Títulos de linha, cabeçalhos de tabela e botões
- `txt-compact-small` — Corpo padrão em formulários e listas
- `txt-compact-xsmall` — Subtítulos auxiliares e metadados
- `tabular-nums` — Obrigatório em valores `Kz`, contadores, revisões e percentagens

### Superfícies & Interação
- `bg-ui-bg-base` — Superfície principal de cartões e inspetores
- `bg-ui-bg-subtle` — Superfície de fundo do preview e barras secundárias
- `bg-ui-bg-component` — Estado ativo em segmentos e botões compactos
- `hover:bg-ui-bg-subtle-hover` — Hover em linhas e itens selecionáveis
- `shadow-elevation-card-rest` — Elevação única de cartão nativo
- `shadow-borders-focus` / `border-ui-border-interactive` — Foco acessível e seleção no preview

---

## 3. Exceção Controlada: Canvas de Pré-Visualização

Dentro do componente `ThemePreviewCanvas`, é esperado usar variáveis dinâmicas do tema da loja (`tokens.bg_canvas`, `tokens.bg_surface`, `tokens.accent_primary`, `tokens.fg_primary`, `tokens.font_pair`). Tudo ao redor dessa moldura (barra de ações, seletor de secções, inspetor lateral, modal do catálogo e gaveta de histórico) deve permanecer 100% em tokens `@medusajs/ui`.
