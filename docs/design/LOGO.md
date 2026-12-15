# Especificação Oficial do Logotipo — MyShop

O logotipo atualizado da **MyShop** combina um monograma minimalista de sacola arredondada em ardósia escura (`#1F2937`) com a letra `"M"` orgânica em branco puro (`#FFFFFF`), acompanhado da palavra `MyShop` em `Inter SemiBold` (`600`) com tracking suave `-0.02em` em carvão `#1A1C20`.

---

## 1. Caminhos Guardados no Repositório

### Ficheiros fonte em `docs/design/logo/` (para documentação, Figma e outros projetos)
| Variante | Ficheiro | Uso indicado |
| :--- | :--- | :--- |
| **Ícone (Fundo Claro)** | `docs/design/logo/myshop-icon.svg` | Favicon, avatares, apps móveis, barras compactas |
| **Ícone (Fundo Escuro)** | `docs/design/logo/myshop-icon-dark.svg` | Temas escuros, overlays, rodapé escuro |
| **Lockup Horizontal (Claro)** | `docs/design/logo/myshop-lockup-light.svg` | Header, barra lateral do Admin, documentos e emails |
| **Lockup Horizontal (Escuro)** | `docs/design/logo/myshop-lockup-dark.svg` | Headers escuros, apresentações e modo dark |

### Ficheiros públicos servidos por URL no Storefront (`apps/storefront/public/images/brand/`)
Disponíveis diretamente em `/images/brand/...`:
- `/images/brand/myshop-icon.svg`
- `/images/brand/myshop-icon-dark.svg`
- `/images/brand/myshop-lockup-light.svg`
- `/images/brand/myshop-lockup-dark.svg`

### Componente React reutilizável (`@myshop/landing`)
Exportado em `apps/myshop/src/index.ts` como `MyShopLogo`:
```tsx
import { MyShopLogo } from "@myshop/landing"

// Exemplos:
<MyShopLogo size="md" variant="lockup" tone="light" />   // Header (ícone 28px + MyShop 17px)
<MyShopLogo size="sm" variant="wordmark" tone="light" /> // Footer minimalista
<MyShopLogo size="lg" variant="icon" tone="light" />     // Ecrã de login / Admin
```

---

## 2. Matriz Oficial de Tamanhos e Variantes

| Token de Tamanho | Ícone (`px`) | Wordmark (`px`) | Gap (`px`) | Onde utilizar |
| :--- | :--- | :--- | :--- | :--- |
| **`xs`** | `18 × 18` | `14px` | `8px` | Badges, cartões internos, menus secundários e breadcrumbs |
| **`sm`** | `22 × 22` | `15px` | `8px` | **Footer** com ícone, barra lateral estreita do Admin, ecrãs móveis |
| **`md`** *(Padrão)* | `28 × 28` | `17px` | `10px` | **Header principal** (Landing Page e Storefront) |
| **`lg`** | `36 × 36` | `22px` | `12px` | Ecrãs de login/registo do Admin, secções de boas-vindas |
| **`xl`** | `48 × 48` | `28px` | `14px` | Onboarding, cartões de partilha OpenGraph e estados vazios |
| **`2xl`** | `64 × 64` | `36px` | `16px` | Capas de apresentação, splash screens e identidade externa |

---

## 3. Especificação Técnica do Vetor (`viewBox="0 0 36 36"`)

- **Base da sacola:** `<rect x="1" y="6" width="34" height="29" rx="9" />` (`#1F2937` no claro / `#FFFFFF` no escuro).
- **Alça superior:** `d="M12.5 8V6C12.5 3.51472 14.5147 1.5 17 1.5H19C21.4853 1.5 23.5 3.51472 23.5 6V8"` com `strokeWidth="2.3"` e `strokeLinecap="round"`.
- **Monograma `"M"`:** `d="M10.5 25.5V15L18 21.5L25.5 15V25.5"` com `strokeWidth="2.5"`, `strokeLinecap="round"` e `strokeLinejoin="round"`.
- **Regras de uso:**
  - Manter pelo menos `8px` de área livre ao redor do logotipo em headers e cards.
  - Não adicionar contornos extras (`border`), sombras pesadas ou gradientes neon ao ícone.
  - Em tamanhos menores que `18px` (ex. favicon `16×16`), utilizar sempre a variante **apenas ícone (`myshop-icon.svg`)** sem texto.
