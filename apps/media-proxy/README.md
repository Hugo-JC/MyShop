# MyShop Media Proxy (Cloudflare Worker + Backblaze B2 Privado)

Proxy leve de leitura pública (`GET` / `HEAD`) para servir imagens do bucket privado Backblaze B2 sob o prefixo `/myshop/` usando assinatura AWS Signature V4 (`aws4fetch`).

- Aceita apenas `GET`, `HEAD` e `OPTIONS` (`405` para `PUT`, `POST` e `DELETE`).
- Bloqueia qualquer caminho fora de `/myshop/` ou tentativas de *path traversal*.
- Serve apenas `image/webp`, `image/jpeg` e `image/png` (`415` para vídeos ou outros tipos).
- Remove cabeçalhos internos `x-amz-*`, `x-bz-*` e `set-cookie`, aplicando `X-Content-Type-Options: nosniff`, `Access-Control-Allow-Origin: *` e `Cache-Control: public, max-age=31536000, immutable`.
- Nunca faz cache de `404` ou erros `5xx`.

## Deploy rápido (4 comandos)

1. Instalar dependências do monorepo:
   ```bash
   pnpm install
   ```
2. Autenticar na Cloudflare:
   ```bash
   pnpm --filter @dtc/media-proxy exec wrangler login
   ```
3. Configurar os segredos (usando os mesmos nomes do backend `B2_KEY_ID` e `B2_APPLICATION_KEY`):
   ```bash
   pnpm --filter @dtc/media-proxy exec wrangler secret put B2_KEY_ID
   pnpm --filter @dtc/media-proxy exec wrangler secret put B2_APPLICATION_KEY
   ```
4. Publicar o Worker:
   ```bash
   pnpm --filter @dtc/media-proxy exec wrangler deploy
   ```

Depois do deploy, copie o URL público (ex.: `https://myshop-media-proxy.<subdominio>.workers.dev`) para a variável `B2_FILE_URL` no `.env` do backend.

> Nota sobre cache: a Cache API (`caches.default`) oferece cache persistente completo em zonas com domínio próprio (ex.: `media.myshop.ao`). Em `*.workers.dev`, recomenda-se associar um subdomínio customizado assim que estiver em produção.
