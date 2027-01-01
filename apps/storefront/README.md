# MyShop Storefront (`@dtc/storefront` · Next.js 16)

Aplicação pública do ecossistema **MyShop** responsável pela Landing Page na raiz (`/`) e pelas vitrines isoladas de cada loja em `/{slug-da-loja}/{país}`.

## Rotas e Resolução Multi-Loja (`src/proxy.ts`)

- **`/` e `/lndpage`**: Servem a Landing Page comercial (`apps/myshop`).
- **`/{slug-da-loja}/{país}`**: Resolve dinamicamente lojas ativas no backend (`/store/myshop/stores/:slug`) ou via lista configurada em modo mock.
- **`/myshop` ou `/{slug-inexistente}`**: Reescrito para `/loja-nao-encontrada` com `HTTP 404`, explicação clara e CTA para regressar à Landing Page (`/`).

## Configuração de Ambiente

```bash
cp .env.template .env.local
```

- Quando `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` está vazio, o storefront funciona automaticamente em **modo mock em memória** (`src/lib/mock-mystore.ts`), permitindo navegar e testar interface sem base de dados ligada.
- Em produção ou ligado ao Medusa backend real, preencha `NEXT_PUBLIC_MEDUSA_BACKEND_URL` e `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`.

## Comandos Principais

```bash
# Desenvolvimento na porta 3000
npm run dev

# Build e lint
npm run build
npm run lint
```

## Notas de Integração e Pagamentos

- **Theme Engine**: Aplica os temas publicados pelo Painel Admin (`Obsidian Noir`, `Sky Blue`, `Slate Minimal`) com pré-visualização segura de rascunhos.
- **Checkout via WhatsApp**: O checkout direto está temporariamente desativado (`NEXT_PUBLIC_CHECKOUT_MODE=whatsapp`). O cliente preenche apenas os dados básicos de contacto e entrega e finaliza pelo botão moderno do WhatsApp com mensagem pré-preenchida.
