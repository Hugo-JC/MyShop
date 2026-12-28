# MyShop Private Storage Worker (Cloudflare Worker + Tigris Privado)

Este Worker é reservado exclusivamente ao **bucket privado do Tigris Storage** (faturas PDF, produtos digitais pagos e documentos de lojistas) sob o prefixo `/myshop/`.

O catálogo público (fotos de produtos, banners e logótipos) é servido diretamente pelo **bucket público do Tigris** com domínio próprio (egress gratuito e replicação global), sem consumir invocações do Worker.

## Configuração

1. Defina as variáveis não sensíveis em `wrangler.toml`:
   - `TIGRIS_PRIVATE_BUCKET`
   - `TIGRIS_ENDPOINT` (padrão `https://t3.storage.dev`)
   - `TIGRIS_REGION` (`auto`)
2. Configure os segredos via CLI (nunca no código):
   - `npx wrangler secret put TIGRIS_ACCESS_KEY_ID`
   - `npx wrangler secret put TIGRIS_SECRET_ACCESS_KEY`
3. Para o domínio próprio do bucket **público** no DNS da Cloudflare, crie o `CNAME` em modo **DNS Only (nuvem cinzenta)** para o Tigris emitir e renovar o certificado SSL automaticamente.
