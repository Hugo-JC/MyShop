# Guia Oficial de Design — MyShop

Este documento regista os princípios visuais, a paleta de cores, a tipografia, a escala de arredondamento, os espaçamentos e o sistema de sombras definidos na Landing Page (`/lndpage`) para que sejam replicados de forma consistente no **Painel Admin**, no **Tema Inicial das Lojas**, em **novas páginas** e em **outros projetos**.

Ficheiros complementares desta pasta:
- `tokens.json` — Tokens estruturados em JSON para Tailwind, JavaScript/TypeScript ou importação no Figma.
- `tokens.css` — Variáveis CSS prontas (`--ms-*`) para uso direto em qualquer aplicação web.
- `LOGO.md` + `logo/` — Especificação completa do logotipo, caminhos e variantes de tamanho.

---

## 1. Como chegámos a esta conclusão (Racional do Design)

O visual anterior parecia técnico, rígido e pesado por quatro motivos concretos que foram eliminados:

1. **Excesso de bordas empilhadas ("caixas dentro de caixas")**: secções com `border-b`, cards com `border`, imagens com `border` e botões com `border` criavam ruído visual. A solução foi **substituir bordas por contraste tonal suave** (`#FAF9F7` ↔ `#FFFFFF` ↔ `#F6F6F4`) e sombras atmosféricas quase imperceptíveis.
2. **Fundo com grelha de quadrados**: linhas de grelha davam aspeto de ferramenta de programador. Foram substituídas por um **brilho radial sutil** (`rgba(59, 130, 246, 0.06)` com `blur-2xl`) sobre porcelana quente `#FAF9F7`.
3. **Preto puro `#09090B` e fonte condensada/pesada (`700`/`800`) + `font-mono` em excesso**: criava contraste agressivo e letras apertadas. Substituímos pelo **tinte carvão suave `#1A1C20`**, ação em **ardósia escura `#1F2937`** e tipografia **`Inter`** apenas nos pesos `400`, `500` e `600`.
4. **Animações bloqueantes (`opacity: 0` em `whileInView`)**: podiam esconder blocos ao fazer scroll rápido. Passámos a renderizar todo o conteúdo visível imediatamente (`opacity: 1`), reservando micro-transições suaves (`cubic-bezier(0.22, 1, 0.36, 1)`) para hover e entrada sutil do topo.

Resultado: uma estética inspirada em **Linear**, **Antigravity** e **Emil Kowalski** — calma, orgânica, respirável e acolhedora para comerciantes em Angola.

---

## 2. Sistema de Cores (Regra 60 · 30 · 10)

### 2.1 Fundos e Superfícies (60% do ecrã)
| Token | Hex / Valor | Onde aplicar |
| :--- | :--- | :--- |
| `--ms-canvas-porcelain` | `#FAF9F7` | Fundo base acolhedor (Hero, secções alternadas, área do formulário) |
| `--ms-canvas-white` | `#FFFFFF` | Secções alternadas limpas e cards elevados sobre `#FAF9F7` |
| `--ms-surface-stone` | `#F6F6F4` | Cards sobre `#FFFFFF`, barras de tabs e itens fechados de lista/FAQ |
| `--ms-surface-stone-hover` | `#F1F1EE` | Estado hover de itens em pedra suave |
| `--ms-surface-stone-active` | `#EAEAE6` | Estado hover de botões secundários neutros |
| `--ms-surface-media-bg` | `#EFECE8` | Fundo de segurança de molduras fotográficas |
| `--ms-header-frosted` | `rgba(250, 249, 247, 0.85)` | Header fixo com `backdrop-blur-lg` e zero borda inferior |

### 2.2 Tinta e Tipografia (30% do ecrã)
| Token | Hex | Onde aplicar |
| :--- | :--- | :--- |
| `--ms-ink-primary` | `#1A1C20` | Títulos H1/H2/H3, logo wordmark e dados principais |
| `--ms-ink-secondary` | `#374151` | Labels de formulário, navegação mobile e listas |
| `--ms-ink-muted` | `#4B5563` | Links secundários e texto auxiliar |
| `--ms-ink-prose` | `#5A606D` | Corpo de texto, parágrafos e respostas do FAQ |
| `--ms-ink-kicker` | `#6B7280` | Subtítulos acima do título (kickers), legendas e micro-métricas |
| `--ms-ink-subtle` | `#9CA3AF` | Notas legais de rodapé e metadados terciários |

### 2.3 Ação, Destaque e Estados (10% do ecrã)
| Token | Hex / Valor | Onde aplicar |
| :--- | :--- | :--- |
| `--ms-action-bg` | `#1F2937` | Botão principal (CTA), botões selecionados, ícone da marca |
| `--ms-action-hover` | `#111827` | Hover do botão principal |
| `--ms-accent-blue` | `#2563EB` | Numeração editorial discreta (`Passo 01`), anéis de foco suaves |
| `--ms-hero-ambient-glow` | `rgba(59, 130, 246, 0.06)` | Halo de profundidade por trás do Hero |
| `--ms-state-success` | `#059669` | Ícones de confirmação e benefícios verificados |
| `--ms-state-error-bg` | `#FFF1F2` | Alerta suave de erro de validação |
| `--ms-state-error-fg` | `#BE123C` | Texto de erro em validação |

> **Regra de Ouro:** Nunca alternar dois blocos iguais lado a lado sem contraste tonal. Se a secção tem fundo `#FAF9F7`, o card em cima dela é `#FFFFFF` com `--ms-shadow-card`. Se a secção tem fundo `#FFFFFF`, o card em cima dela é `#F6F6F4` (sem sombra pesada nem borda).

---

## 3. Tipografia Suave

- **Família única:** `Inter` carregada nos pesos `400` (Regular), `500` (Medium) e `600` (SemiBold), com fallback `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
- **Proibições:** Não usar peso `700`/`800` em blocos grandes, não usar tudo em MAIÚSCULAS (`uppercase`) nos títulos/kickers e evitar `font-mono` em textos comerciais (para números e valores em Kz, usar `tabular-nums` dentro da própria fonte `Inter`).

| Elemento | Tamanho | Peso | Altura de linha | Tracking |
| :--- | :--- | :--- | :--- | :--- |
| **Hero `H1`** | `clamp(2.15rem, 4.3vw, 3.5rem)` (`34px–56px`) | `600` | `1.12` | `-0.02em` |
| **Título de Secção `H2`** | `24px` (mobile) / `36px` (desktop) | `600` | `1.16` | `-0.02em` |
| **Subtítulo de Card `H3`** | `20px` (mobile) / `22px` (desktop) | `600` | `1.28` | `-0.015em` |
| **Citação / Prova Social** | `20px` (mobile) / `26px` (desktop) | `500` | `1.35` | `-0.015em` |
| **Métrica KPI** | `24px` (mobile) / `28px` (desktop) | `600` | `1.15` | `-0.02em` (`tabular-nums`) |
| **Parágrafo Destaque** | `16px–17px` | `400` | `1.68` | `0em` |
| **Corpo Padrão** | `14px–15px` | `400` | `1.65` | `0em` |
| **Kicker / Label** | `12px–13px` | `500` | `1.5` | `0em` |

---

## 4. Arredondamento, Espaçamento e Elevação

### Escala de Arredondamento (Regra Concêntrica: `r_interno = r_externo - padding`)
- `24px` (`rounded-3xl`) — Contentores externos principais, cards de destaque e imagem Hero `16:9`.
- `16px` (`rounded-2xl`) — Imagens dentro de cards (`padding` ~28px), itens de FAQ, cartões internos do simulador e ícones quadrados `40px`.
- `12px` (`rounded-xl`) — Botões primários/secundários, inputs de formulário, seletores e barra de links mobile.
- `8px` (`rounded-lg`) — Anéis de foco de acessibilidade em links.

### Espaçamento e Largura
- **Largura máxima do conteúdo:** `1160px` (`max-w-[1160px] mx-auto`).
- **Margem lateral padrão:** `20px` mobile (`px-5`) / `32px` desktop (`sm:px-8`).
- **Respiro vertical entre secções:** `80px` mobile (`py-20`) / `112px` desktop (`sm:py-28`).
- **Padding interno de cards:** `28px` mobile (`p-7`) / `36px` desktop (`sm:p-9`), e `48px` em blocos especiais (`sm:p-12`).
- **Gap entre cards em grelha:** `28px` (`gap-7`).

### Sombras (Substituem Bordas)
- Card branco sobre `#FAF9F7`: `0 4px 30px -10px rgba(24, 24, 27, 0.06)`
- Imagem solta: `0 14px 40px -14px rgba(24, 24, 27, 0.09)`
- Botão CTA principal: `0 8px 20px -6px rgba(31, 41, 55, 0.28)`
- Chip de ícone (`40x40`): `0 2px 10px rgba(0, 0, 0, 0.04)`

---

## 5. Guia de Replicação noutros Sítios

### No Tema Inicial da Loja (Storefront Base)
- Usar `#FAF9F7` no topo/fundo geral da loja e `#F6F6F4` nos cards de produto sem bordas rígidas.
- Fotos de produto em `rounded-2xl` sobre `#EFECE8` para não mostrar cortes bruscos em imagens PNG/JPG.
- Manter preços em Kwanza com `tabular-nums` e peso `500`–`600` (evitar negritos pesados).
- Botão "Adicionar ao carrinho" em `#1F2937` (`rounded-xl`, `h-11` / `h-12`).

### No Painel Admin (Medusa Admin & Gestão)
- O Painel Admin segue o sistema visual nativo do **Medusa Admin Dashboard (`@medusajs/ui`)** com suporte automático a Light e Dark Mode — **não** aplicar a paleta `#FAF9F7` / `#F6F6F4` nem cantos `rounded-3xl` na interface administrativa.
- Consulte a especificação completa, tokens semânticos, anatomia de `Container` / `Table` e regras de navegação em [`docs/design/Admin/README.md`](./Admin/README.md) e [`docs/design/Admin/tokens.md`](./Admin/tokens.md).

### Em Novas Páginas de Produto / Onboarding
- Seguir estritamente o cabeçalho de 3 zonas sem borda inferior (`Logo` · `Links limpos` · `1 Ação Primária`).
- Alternar fundo `#FAF9F7` → `#FFFFFF` → `#FAF9F7` entre secções em vez de colocar linhas `border-b`.
- Nunca bloquear conteúdo com `whileInView opacity: 0`; usar `cubic-bezier(0.22, 1, 0.36, 1)` em `150ms–200ms` para micro-interações.
