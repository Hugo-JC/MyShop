# MyShop — Pacote da Landing Page no Monorepo (`apps/myshop`)

Este pacote contém a Landing Page comercial oficial da plataforma **MyShop** para o mercado angolano: hero em Kwanzas, pilares de migração com **checkout via WhatsApp**, simulador interativo de horas/receita em AOA, tabela de planos editável, FAQ filtrável e formulário de adesão.

## Rotas da Landing Page

- **Rota principal (`/`)**: Servida diretamente em `apps/storefront/src/app/page.tsx` para qualquer acesso à raiz (`localhost:3000`, `myshop.ao`, etc.).
- **Rota `/lndpage`**: Mantida em `apps/storefront/src/app/lndpage/page.tsx` como acesso alternativo direto.
- **Lojas em path**: As lojas dos comerciantes vivem em `/{slug-da-loja}/{país}` (ex.: `/flagship-store/dk`). O slug `myshop` é reservado e apresenta a página *"Esta loja não existe"*.

## Como Editar Planos, Preços e Privilégios

Todos os planos exibidos na secção `#planos` são configuráveis diretamente em `src/lib/migration-logic.ts` através do array `MYSHOP_PLANS`:

- `name` e `tagline`: Nome comercial e resumo curto do plano.
- `monthlyPriceAOA` / `annualMonthlyPriceAOA`: Valores em Kwanza (ou `null` para preço sob consulta).
- `features`: Lista de privilégios incluídos no cartão.
- `highlighted`: Define o plano em destaque visual.

## Imagens da Landing Page

Todas as imagens estão organizadas em `apps/storefront/public/images/landing/`:

| Arquivo | Uso na Landing Page |
| :--- | :--- |
| `01-hero-estudio-luanda.jpg` | Banner principal do Hero (16:9) |
| `02-checkout-multicaixa-luanda.jpg` | Cartão de pedidos organizados no Admin e checkout via WhatsApp (4:3) |
| `03-vitrine-loja-moda.jpg` | Vitrine de moda e catálogo com variantes (4:3) |
| `04-migracao-estoque-envios.jpg` | Card de migração de catálogo e logística provincial (4:3) |
| `05-depoimento-fundadora-angola.jpg` | Retrato do estudo de caso em Luanda (1:1) |

Basta substituir o ficheiro mantendo o mesmo nome ou atualizar `src/lib/media-assets.ts`.
