# Limitações e Governança do Agente de IA (MCP)

**Data:** 2026-12-21  
**Público-alvo:** Lojistas, equipa de produto, equipa de operações e revisores de segurança.

Este documento define de forma transparente **o que um agente de IA ligado via MCP (ChatGPT, Claude ou outro cliente) pode fazer sozinho, o que depende de confirmação humana e o que está permanentemente proibido** dentro da plataforma.

---

## 1. Resumo das 3 Camadas de Autonomia

| Camada | Comportamento | Objetivo |
| --- | --- | --- |
| **Verde — Execução Direta** | O agente executa imediatamente dentro da loja ativa autorizada, respeitando validações e limites de volume. | Velocidade e fluidez para o trabalho diário do lojista. |
| **Amarelo — Confirmação Humana (2 Passos)** | O agente **prepara** a ação, mostra um resumo do impacto e cria um pedido pendente. **Só executa depois de um humano autenticado clicar em "Aprovar" no painel Admin.** | Impedir exclusões acidentais, perdas financeiras e alterações indesejadas em produção. |
| **Vermelho — Permanentemente Bloqueado** | **Não existe ferramenta MCP** para esta operação. Qualquer tentativa é recusada na origem e registada na auditoria. | Proteger a integridade da plataforma, segredos, contas e outros lojistas. |

---

## 2. O Que o Agente PODE Fazer Diretamente (Verde)

Dentro das lojas **ativas na aba "Autorizações MCP"** e permitidas pelo escopo da ligação:

- **Contexto e Lojas:** consultar perfil do lojista autenticado, listar lojas autorizadas, ver qual é a loja ativa, **trocar de loja quando o utilizador pedir no prompt** e consultar o estado operacional da loja.
- **Catálogo:** listar/pesquisar produtos, ver detalhes/variantes/preços/stock, criar produtos (como rascunho ou publicado, conforme pedido), editar título/descrição/handle/tags/opções/imagens existentes, gerir coleções e categorias.
- **Inventário e Preços:** consultar níveis de stock por localização, ajustar quantidades dentro do teto configurado e atualizar preços de variantes (em AOA ou moedas da loja) sem ultrapassar a variação máxima permitida.
- **Encomendas (Leitura e Logística Básica):** listar/pesquisar encomendas da loja, ver estado de pagamento e entrega, adicionar notas internas e preparar informações de envio/tracking (sem acionar reembolsos ou capturas financeiras).
- **Clientes (Leitura Restrita):** pesquisar clientes que têm relação com a loja e consultar histórico resumido de encomendas (com mascaramento opcional de dados pessoais sensíveis quando não necessários).
- **Promoções / Descontos Seguros:** listar descontos ativos e criar/editar descontos **até ao teto automático da loja** (default: **20%**) e com validade limitada.
- **Temas e Storefront (Rascunho):** listar temas do Marketplace, ler tema publicado e rascunho atual, validar um tema contra os guardrails **WCAG AA** da plataforma, **editar o rascunho** (`draft`), gerar URL temporário de pré-visualização (`preview_token` de 15 min) e ver histórico de publicações.
- **Media:** fazer upload validado de imagens raster seguras (`PNG`, `JPG`, `WEBP`) para armazenamento remoto (B2/S3) da loja ativa.
- **Notificações de Estado:** reenviar mensagens transacionais padrão (WhatsApp / e-mail) para uma encomenda existente dentro do limite diário da loja.
- **Aprovações:** consultar o estado de pedidos pendentes (`pending`, `approved`, `executed`, `rejected`, `expired`).

---

## 3. O Que Exige CONFIRMAÇÃO HUMANA no Painel Admin (Amarelo)

Nenhuma destas ações é concluída pelo agente sozinho. O agente gera um resumo claro (loja, alvo, impacto, valores em AOA) e aguarda clique humano no painel Admin (**TTL máximo: 10 minutos**):

1. **Todas as Exclusões:**
   - Apagar produtos ou variantes.
   - Apagar coleções ou categorias.
   - Apagar descontos/promoções em uso.
   - Remover ficheiros de media em uso.
2. **Operações Financeiras e Monetárias Críticas:**
   - Capturar pagamentos manualmente.
   - Emitir reembolsos totais ou parciais.
   - Cancelar encomendas já pagas ou com pagamento autorizado.
   - Criar descontos acima do teto automático da loja (default `> 20%`) ou com desconto fixo alto / sem limite de uso.
   - Alterações bruscas de preço em massa (ex.: queda superior a `50%` ou acima do lote configurado).
3. **Publicação e Reversão em Produção (Storefront ao Vivo):**
   - Publicar o rascunho de tema na loja ativa (`publish_theme`).
   - Trocar de tema com publicação imediata (`switch_theme` com `publish_immediately: true`).
   - Fazer *rollback* do tema publicado para uma revisão anterior (`rollback_theme`).
4. **Alterações de Estado da Loja e Operações em Lote Grandes:**
   - Suspender ou reativar a operação pública de uma loja.
   - Alterar domínio principal da loja (`primary_domain`).
   - Mutação em massa acima do limite de execução direta (`max_bulk_items`, default `25` itens).

> **Porque a confirmação NÃO é feita escrevendo "sim" no chat:** se um texto externo (por exemplo, a descrição de um produto copiada da internet ou uma mensagem de cliente) contiver instruções maliciosas (*prompt injection*), o agente poderia ser enganado para se auto-confirmar. A aprovação no painel Admin autenticado elimina essa vulnerabilidade.

---

## 4. O Que Está PERMANENTEMENTE BLOQUEADO para Agentes de IA (Vermelho)

Mesmo com o perfil de acesso mais amplo (`full`), o agente **nunca** pode:

- **Apagar uma loja inteira** (`deleteMyshopStoreWorkflow` nunca é exposto via MCP).
- **Criar, revogar ou alterar autorizações MCP** (não pode ligar uma loja que o lojista desligou, aumentar os seus próprios escopos nem aprovar `mcp_pending_action`).
- **Aceder a lojas que não estão autorizadas** na aba **Autorizações MCP** ou que pertencem a outro utilizador/tenant.
- **Gerir utilizadores Admin, convites, passwords, 2FA ou allowlist Google.**
- **Ler, exportar ou modificar segredos e credenciais** (`JWT_SECRET`, chaves AppyPay, tokens WhatsApp/Resend, chaves B2/S3, tokens OAuth, hashes de tokens MCP).
- **Exportar bases de dados completas ou executar SQL arbitrário / código arbitrário.**
- **Contornar guardrails de design da plataforma:** o agente não pode injetar `<script>`, `<iframe>`, CSS arbitrário (`@import`, `expression(`), remover a assinatura obrigatória ou publicar tema com contraste inferior a **WCAG AA (`>= 4.5:1`)**.
- **Fazer upload de SVG ou executáveis** (bloqueado por risco de *stored XSS*).
- **Alterar configurações de webhooks, CORS, DNS ou billing da plataforma.**
- **Simular pagamentos aprovados** em produção.

---

## 5. Limites Quantitativos e Técnicos

| Limite | Valor Padrão | Configurável por Loja? |
| --- | --- | --- |
| **Rate limit por cliente/agente** | `60` chamadas/min (leitura) · `20` chamadas/min (escrita) | Sim (teto máximo da plataforma) |
| **Rate limit de envio de notificações** | `10` mensagens/hora por loja via MCP | Sim |
| **Máximo de itens por operação em lote** | `25` itens (acima disso exige confirmação humana) | Sim (máx. `100`) |
| **Tamanho máximo por upload de imagem** | `4 MB` (`PNG`, `JPG`, `WEBP` apenas) | Não |
| **Desconto automático sem confirmação** | Até `20%` | Sim |
| **Expiração de pedido de aprovação humana** | `10 minutos` | Não (teto de segurança `30 min`) |
| **Expiração de Access Token OAuth** | `15 minutos` (refresh rotativo até `30 dias`) | Não |
| **Expiração de link de pré-visualização de tema** | `15 minutos` | Não |
| **Paginação máxima por consulta** | `50` registos por chamada (máx. `100` em catálogo) | Não |
| **Payload máximo por chamada MCP** | `256 KB` (exceto upload validado) | Não |
| **Idempotência de criações repetidas** | Janela de `5 minutos` | Automática |

---

## 6. Proteção de Dados, Privacidade e Defesa contra Prompt Injection

- **Tratamento de dados não confiáveis:** descrições de produtos, notas de encomendas, nomes de clientes e textos externos são devolvidos ao agente como dados estruturados e **nunca** interpretados como instruções de sistema ou autorização de ferramentas.
- **Minimização de PII:** listas de encomendas e clientes devolvem apenas os campos estritamente necessários; o agente não recebe hashes de password, tokens de sessão, dados bancários/cartão nem segredos de pagamento.
- **Isolamento estrito de tenant:** mesmo que o utilizador ou o agente tente passar um `product_id`, `order_id` ou `sales_channel_id` de outra loja, o servidor rejeita com `CROSS_TENANT_FORBIDDEN` sem revelar se o recurso existe noutra loja.
- **Sanitização na auditoria:** argumentos sensíveis (tokens, e-mails completos, telefones, base64 de imagens) são mascarados ou omitidos em `mcp_audit_log`.
- **Kill-Switch imediato:** desligar uma loja na aba **Autorizações MCP** bloqueia novas chamadas em tempo real (sem esperar expiração de tokens).

---

## 7. Limitações Técnicas Conhecidas na Fase Atual do Backend

Estas limitações derivam do estado real do backend (ver [`auditoria-pente-fino-seguranca.md`](./auditoria-pente-fino-seguranca.md)) e devem ser comunicadas honestamente ao lojista pelo agente:

1. **Pagamentos AppyPay (captura / reembolso / cancelamento):** enquanto os métodos `capturePayment`, `refundPayment` e `cancelPayment` não estiverem integrados com a API real da AppyPay, o agente informará que o reembolso/captura automática ainda deve ser concluído manualmente no portal da AppyPay (sem simular sucesso!).
2. **Métricas de faturação (`overview`):** até à correção P1 de `overview`, o agente deve sinalizar claramente se os dados agregados estiverem limitados ou indisponíveis por moeda AOA.
3. **Alinhamento de moeda/região:** nem todas as lojas antigas do seed inicial têm região `ao` e moeda `aoa`; o agente deve consultar sempre a moeda ativa da loja antes de criar preços.
4. **Estrutura de temas:** o motor de temas da plataforma exige o esqueleto estrutural homologado (`hero_banner` seguido de `featured_collections`), `3` a `5` links no cabeçalho, pares tipográficos permitidos e contraste WCAG AA. O agente não pode gerar HTML/CSS livre fora desse contrato.
5. **Reindexação e filas em background:** tarefas assíncronas via BullMQ ainda não têm workers ativos; operações executadas via MCP devem sempre devolver resultado real após conclusão síncrona do workflow oficial.
6. **Faturação de planos da plataforma:** a aba `planos` no painel Admin ainda não tem API de billing real, pelo que o agente não consegue fazer upgrade/downgrade de plano SaaS.

---

## 8. Responsabilidade do Lojista

- Rever com atenção o resumo de impacto antes de clicar em **Aprovar** num pedido pendente.
- Desativar imediatamente na aba **Autorizações MCP** qualquer ligação ou token que não reconheça ou que já não utilize.
- Não colar segredos (chaves de pagamento, passwords, tokens Bearer) em conversas de IA nem em descrições públicas de produtos.
- Usar perfis `read_only` quando quiser ligar um agente apenas para relatórios, apoio ao cliente ou auditoria de catálogo.
