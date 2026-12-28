# MyShop Media Proxy (Cloudflare Worker + Tigris Privado)

Este Worker permite que o seu **bucket privado do Tigris Storage** sirva imagens públicas do catálogo (`products`, `brand`, `hero`, `editorial`, `themes`) de forma rápida e sem expor credenciais S3.

- **Pastas públicas permitidas (cache imutável na borda):** `/myshop/<storeId>/{products,brand,hero,editorial,themes}/<ficheiro>` (apenas `image/webp`, `image/jpeg`, `image/png`).
- **Pastas privadas bloqueadas (`HTTP 403`):** `invoices`, `digital` e `documents` nunca passam por este Worker — continuam acessíveis apenas por URLs pré-assinadas autenticadas no backend (`POST /admin/mystore/uploads/private-url`).
- **Fallback automático sem Worker:** enquanto `TIGRIS_PUBLIC_URL` não estiver definido, o próprio backend Medusa serve as mesmas pastas públicas através de `GET /media/myshop/<storeId>/<pasta>/<ficheiro>`.

## Configuração do Worker

1. Defina as variáveis não sensíveis em `wrangler.toml`:
   - `TIGRIS_PRIVATE_BUCKET` (nome do seu bucket privado no Tigris)
   - `TIGRIS_ENDPOINT` (padrão `https://t3.storage.dev`)
   - `TIGRIS_REGION` (`auto`)
2. Configure os segredos via CLI (nunca no código):
   - `npx wrangler secret put TIGRIS_ACCESS_KEY_ID`
   - `npx wrangler secret put TIGRIS_SECRET_ACCESS_KEY`
3. Associe um domínio personalizado ao Worker na Cloudflare (ex.: `media.sua-plataforma.ao`) e defina `TIGRIS_PUBLIC_URL=https://media.sua-plataforma.ao` no backend.

## CORS no Bucket Privado do Tigris (para upload direto rápido pelo navegador)

No painel do Tigris, adicione uma regra de CORS ao bucket privado para permitir `PUT` direto do painel Admin (mesmo sem esta regra, o MyShop faz fallback automático pelo servidor):

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:9000",
      "https://admin.sua-plataforma.ao"
    ],
    "AllowedMethods": ["PUT", "HEAD", "GET"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```
