# Segurança — Registo de Riscos e Defesas do Backend

Este documento acompanha em linguagem direta os pontos fortes já verificados e os riscos reais que estão a ser reforçados durante a Operação 7 Dias.

## 1. Pontos Fortes Já Confirmados por Testes

- **Isolamento de lojas no backend e storefront:** Resolução de tenant validada no servidor, bloqueio fechado sem loja ativa em rotas administrativas, cookies de carrinho e favoritos separados por loja e remoção de cabeçalhos internos enviados pelo cliente.
- **Proteção contra conteúdo perigoso em uploads:** Bloqueio de SVG, vídeo, HTML e XML, separação estrita entre pastas públicas (`products`, `brand`, `hero`, `editorial`, `themes`) e restritas (`invoices`, `digital`, `documents`), checagem de posse por loja (`myshop/<storeId>/`) e validação de tipo real por assinatura de bytes (`validateRasterImageUpload`).
- **Higiene criptográfica e ligações externas:** Verificação HMAC-SHA256 em tempo constante, janela anti-replay em assinaturas temporais, construção estrita de links `https://wa.me/...`, escape de HTML em notificações, validação de DSN do Sentry e ocultação recursiva de segredos em logs.
- **Pesquisa isolada por loja:** Filtros Meilisearch forçam `sales_channel_ids` da loja ativa e impedem substituição via filtros extras.

## 2. Registo Priorizado de Riscos (A Resolver na Semana)

| ID | Severidade | Área | Descrição direta | Dia alvo | Estado |
| --- | --- | --- | --- | --- | --- |
| SEC-01 | **Crítica** | Dependências (`apps/storefront`) | `next` e `eslint-config-next` atualizados para `16.5.3` (`bun audit --audit-level=critical` com 0 vulnerabilidades críticas). | Dia 06 | **Concluído (Dia 06)** |
| SEC-02 | **Alta** | Dependências (`apps/backend`) | `tar@7.5.24` (transitiva de build via `@medusajs/bundler`, sem importação em runtime). Aguardar atualização upstream do Medusa. | Dia 06 | **Mitigado (build-time; Dia 06)** |
| SEC-03 | **Alta** | Autenticação (`/auth/myshop/register`) | Respostas de conflito uniformizadas, formato de e-mail validado e erros internos ocultados do cliente; rate limit de 10/15min confirmado. | Dia 02 | **Concluído (Dia 02)** |
| SEC-04 | **Alta** | Proteção de tráfego (`security.ts`) | Pipeline atómico no Redis (`SET NX PX` + `INCR` + `PTTL`) com cura automática para chaves sem expiração (`ttl === -1`). | Dia 03 | **Concluído (Dia 03)** |
| SEC-05 | **Alta** | Validação de vídeo externo | Links diretos `.mp4/.webm/.m3u8/.ogg` restritos a hosts confiáveis (`myshop.ao`, `t3.storage.dev`, `tigris.dev`, env); IPv6/CGNAT bloqueados e `VideoPreview` alinhado com lista exata. | Dia 04 | **Concluído (Dia 04)** |
| SEC-06 | **Média** | Isolamento multi-loja (`admin-tenant-scope.ts`) | Uploads agora validam posse do produto antes de aninhar, `DELETE` verifica todo o caminho multi-segmento, `orders` bloqueia troca em `PATCH`/`PUT`, URLs malformadas e `metadata: null` tratados com segurança. | Dia 02 | **Concluído (Dia 02)** |
| SEC-07 | **Média** | Segredos e ambiente (`env.ts`) | `validateProductionEnv` exige segredos principais >= 32 caracteres sem valores padrão e alerta quando Redis não está configurado em produção. | Dia 05 | **Concluído (Dia 05)** |
| SEC-08 | **Média** | Proteção de origem e proxy (`security.ts`) | Saneamento de IP validado, tratamento de `Origin` em array, bloqueio de `Sec-Fetch-Site: cross-site` e checagem de `Referer` em mutações por cookie. Confirmar confiança do proxy no staging. | Dia 03 | **Concluído (Dia 03)** |
| SEC-09 | **Média** | Cabeçalhos e tempo real | Rotas JSON com CSP estrita e `X-Frame-Options: DENY`; ponte Redis com cooldown de 15s e limpeza de SSE encerrado. Limite de conexões SSE segue por instância em memória. | Dia 03 | **Concluído (Dia 03)** |
| SEC-10 | **Média** | Armazenamento direto (`tigris-storage.ts`) | `allowRootKey` restrito a nomes planos, limites por pasta e TTL reforçados em `tigris-file`, erro de produção ocultado e `media-proxy` alinhado. Confirmar política de bucket no staging para PUT direto. | Dia 04 | **Concluído (Dia 04)** |
| SEC-11 | **Baixa** | Confiabilidade de testes | Removido mock global de `cache` em `tenant-resolution.unit.spec.ts`; suíte completa do backend passa 198/198 em lote único. | Dia 05 / Dia 06 | **Concluído (Dia 05)** |
| SEC-12 | **Baixa** | Higiene de configuração | Variáveis legadas (`NEXT_PUBLIC_ADYEN_*`, `NEXT_PUBLIC_STRIPE_KEY`, `NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY`, `MEDUSA_CLOUD_S3_*`) comentadas e isoladas numa secção opcional em `.env.example`. | Dia 07 | **Concluído (Dia 07)** |

## 3. Regra de Bloqueio para o Primeiro Testador

Nenhum item **Crítico** ou **Alto** exposto ao testador (especialmente `SEC-01` e `SEC-02`) deve ficar aberto sem mitigação documentada ou atualização aplicada antes do **Go / No-Go do Dia 7**.
