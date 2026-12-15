# MyShop — Pacote de Landing Page no Monorepo (`apps/myshop`)

Este pacote contém a Landing Page oficial da plataforma **MyShop** (voltada para o mercado Angolano) e os utilitários de roteamento preparados para a arquitetura **multi-loja por path** (`/nome-da-loja`).

## Rota Atual vs. Rota Principal Futura

- **Estado atual**: A Landing Page está servida em `/lndpage` (via `apps/storefront/src/app/lndpage/page.tsx`).
- **Transição para rota principal (`/`)**: Quando estiver pronto para promover a Landing Page a página inicial do domínio principal e servir as lojas em `/<slug-da-loja>`, altere `LANDING_ROUTE_CONFIG` em `src/lib/routing.ts` e mova o ponto de entrada para `apps/storefront/src/app/page.tsx`.

## Como Trocar as Imagens

Todas as imagens da Landing Page estão organizadas com nomes descritivos em:
`apps/storefront/public/images/landing/`

| Arquivo | Uso na Landing Page |
| --- | --- |
| `01-hero-estudio-luanda.jpg` | Banner principal do Hero (16:9) |
| `02-checkout-multicaixa-luanda.jpg` | Cartão de pagamentos locais e Multicaixa Express (4:3) |
| `03-vitrine-loja-moda.jpg` | Vitrine de moda e pré-visualização das lojas em path (4:3) |
| `04-migracao-estoque-envios.jpg` | Card de migração de catálogo e logística provincial (4:3) |
| `05-depoimento-fundadora-angola.jpg` | Retrato do estudo de caso e depoimento em Luanda (1:1) |

Basta substituir o ficheiro mantendo o mesmo nome (ou atualizar `LANDING_MEDIA_ASSETS` em `src/lib/media-assets.ts`).
