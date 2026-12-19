# MyShop --- Arquitetura de Informação e Navegação do Admin

**Documento:** 02 --- Simplificação da navegação\
**Projeto:** MyShop\
**Âmbito:** Sidebar, agrupamento de páginas, nomes, destinos e
responsabilidades\
**Estado:** Especificação de auditoria e implementação

------------------------------------------------------------------------

## 1. Objetivo

Simplificar a navegação administrativa para que cada função tenha um
único lugar lógico. O utilizador não deve encontrar duas entradas que
conduzem a ferramentas semelhantes, nem precisar de adivinhar onde uma
tarefa está localizada.

A implementação deve partir do código real do repositório. Este
documento define a direção desejada, mas não autoriza apagar
funcionalidades existentes apenas porque os nomes parecem semelhantes.

### Resultado pretendido

-   Menos itens de navegação.
-   Grupos curtos e previsíveis.
-   Uma única fonte de verdade para cada funcionalidade.
-   Nomes compreensíveis para lojistas.
-   Separação clara entre gestão comercial, gestão da loja online e
    configurações.
-   O Theme Editor abre num ambiente dedicado e não fica preso ao layout
    normal do admin.

------------------------------------------------------------------------

## 2. Regra fundamental: uma capacidade, um destino principal

Antes de alterar a sidebar:

1.  Inventariar todas as rotas, páginas, widgets, ações e links
    internos.
2.  Identificar o que cada página realmente permite fazer.
3.  Comparar capacidades, não apenas nomes.
4.  Identificar duplicações reais, sobreposições parciais e ferramentas
    complementares.
5.  Escolher um destino principal para cada capacidade.
6.  Transformar as outras entradas em tabs, subsecções, ações
    contextuais ou redirecionamentos --- apenas quando isso fizer
    sentido.
7.  Preservar URLs úteis e compatibilidade de rotas sempre que possível.

**Não apagar páginas, componentes, endpoints, dados ou funcionalidades
sem confirmar que estão realmente duplicados e que a migração não quebra
fluxos existentes.**

------------------------------------------------------------------------

## 3. Navegação proposta

Esta é a estrutura-alvo a validar contra as rotas e capacidades
existentes.

``` text
MyShop
├── Início
│
├── Vendas
│   ├── Pedidos
│   ├── Produtos
│   ├── Coleções
│   ├── Clientes
│   └── Descontos
│
├── Loja online
│   ├── Temas
│   └── Conteúdo
│
├── Análise
│
└── Configurações
```

### Regras sobre a estrutura

-   `Início` é o único destino principal para o dashboard geral.
-   `MyShop Hub` não deve aparecer como uma segunda entrada se for
    apenas outro nome para o dashboard. Se tiver capacidades exclusivas,
    integrar essas capacidades no Início ou numa secção coerente, sem
    manter duas páginas concorrentes.
-   `Análise` é um destino único para métricas, relatórios e Live View,
    caso essas capacidades já existam.
-   `Temas` é a entrada para a gestão de temas. A ação **Personalizar**
    abre o Theme Editor em modo dedicado.
-   `Conteúdo` só deve existir se houver funcionalidades reais de gestão
    de conteúdo que não pertençam ao editor de temas ou a
    Produtos/Coleções.
-   `Descontos` deve ser o destino principal para criar e gerir
    descontos. Não manter um segundo "Discounts Studio" na sidebar se
    for a mesma capacidade; o nome interno do módulo pode permanecer.
-   `Configurações` é o destino para configuração da loja, conta e
    integrações, respeitando os níveis e permissões já existentes.

------------------------------------------------------------------------

## 4. Auditoria específica das áreas já identificadas

O repositório já contém ou contém referências a estas áreas. Confirmar o
estado atual antes de decidir o destino final.

  -----------------------------------------------------------------------
  Área existente          Decisão de navegação    Verificação necessária
                          pretendida              
  ----------------------- ----------------------- -----------------------
  `myshop-hub`            Início                  Confirmar se é o
                                                  dashboard geral ou
                                                  contém ferramentas
                                                  únicas

  `analytics`             Análise                 Consolidar relatórios e
                                                  Live View quando forem
                                                  parte do mesmo domínio

  `catalog-studio`        Produtos / Catálogo     Verificar se inclui
                                                  produtos, coleções,
                                                  metacampos e outras
                                                  capacidades distintas

  `discounts-studio`      Descontos               Um destino principal
                                                  para gerir descontos

  `markets`               Configurações ou        Determinar se é
                          Vendas, conforme o      configuração de
                          fluxo real              mercados,
                                                  disponibilidade
                                                  comercial ou gestão de
                                                  canais

  `themes`                Loja online \> Temas    Gestão, instalação,
                                                  publicação e seleção de
                                                  temas

  Theme Editor            Ambiente dedicado       Não deve herdar a
                                                  sidebar administrativa

  `settings`              Configurações           Agrupar por domínio,
                                                  sem duplicar controlos
                                                  existentes noutras
                                                  páginas
  -----------------------------------------------------------------------

### Produtos, coleções, metacampos e metaobjetos

Não presumir que tudo é a mesma funcionalidade.

-   Produtos: criação, edição, inventário e organização de produtos.
-   Coleções: agrupamento e organização de produtos.
-   Metacampos: dados estruturados adicionais associados a recursos.
-   Metaobjetos: estruturas de conteúdo reutilizáveis, se implementadas.

Se o `Catalog Studio` já contém estas áreas, manter um único destino
`Produtos` ou `Catálogo` com tabs/subnavegação interna. Não criar quatro
entradas na sidebar se o utilizador executa essas tarefas dentro do
mesmo contexto.

Se alguma destas capacidades for suficientemente distinta e tiver
utilização frequente, pode ser uma subentrada do grupo Vendas --- mas
não deve aparecer simultaneamente em dois lugares.

### Mercados e catálogos

-   Não confundir `Markets` com catálogos de produtos.
-   Mercados podem envolver países/regiões, moeda, disponibilidade,
    preços e regras comerciais.
-   Catálogos podem representar conjuntos de produtos/preços
    disponibilizados a determinados contextos.
-   Colocar cada ferramenta segundo a tarefa que resolve, não segundo o
    nome técnico do módulo.
-   Se forem funcionalidades avançadas e pouco frequentes, podem ficar
    em Configurações \> Mercados/Catálogos, desde que o fluxo real o
    justifique.

### Analytics, crescimento e Live View

-   Um único destino `Análise`.
-   Dentro dele, separar por tabs ou navegação local, por exemplo: Visão
    geral, Relatórios e Tempo real.
-   Não manter `Crescimento`, `Analytics` e `Live View` como três
    entradas independentes se forem vistas diferentes dos mesmos dados.
-   Não inventar dados, métricas, eventos ou relatórios para preencher a
    página.

------------------------------------------------------------------------

## 5. Regras para nomes e rótulos

Preferir nomes curtos, familiares e consistentes:

  Evitar como rótulo principal   Preferir
  ------------------------------ ----------------------
  MyShop Hub                     Início
  Analytics                      Análise
  Catalog Studio                 Produtos ou Catálogo
  Discounts Studio               Descontos
  Theme Studio                   Temas / Personalizar
  Settings                       Configurações

Os nomes técnicos dos diretórios, módulos ou componentes podem continuar
iguais. Esta especificação trata da experiência de navegação, não exige
renomear pastas ou APIs.

Não misturar português e inglês nos rótulos visíveis, exceto nomes
próprios de tecnologias ou conceitos que não tenham tradução clara.

------------------------------------------------------------------------

## 6. Comportamento da sidebar

### Desktop

-   Largura estável e discreta.
-   Logo/nome MyShop no topo.
-   Grupos com espaçamento consistente.
-   Ícones Lucide de tamanho uniforme.
-   Um item ativo por nível.
-   Grupos expansíveis apenas quando tiverem subitens suficientes.
-   Ações secundárias e perfil/conta na zona inferior, se já existirem.
-   Pesquisa global acessível sem ocupar espaço excessivo.

### Tablet e mobile

-   Sidebar colapsável ou drawer.
-   Fechar após navegação quando adequado.
-   Não criar uma segunda versão da navegação com destinos diferentes.
-   Manter o acesso a pesquisa e conta.

### Estado ativo

-   Fundo subtil, texto com contraste e ícone coerente.
-   Não usar cores diferentes por grupo.
-   O estado ativo deve acompanhar a rota atual, inclusive em subrotas.
-   Não marcar simultaneamente pai e vários irmãos como ativos.

------------------------------------------------------------------------

## 7. Pesquisa e ações contextuais

-   A pesquisa global deve encontrar páginas e recursos, não substituir
    a organização da sidebar.
-   Ações frequentes podem estar no header da página, por exemplo
    "Adicionar produto" dentro de Produtos.
-   Não criar um item de sidebar para cada ação.
-   Ações relacionadas com um recurso devem ficar junto desse recurso.
-   Menus contextuais devem agrupar ações secundárias, não esconder a
    ação primária.

------------------------------------------------------------------------

## 8. Theme Editor: regra de navegação especial

O fluxo deve ser:

1.  Admin normal \> Loja online \> Temas.
2.  O utilizador escolhe um tema.
3.  Clica em **Personalizar**.
4.  A aplicação entra numa rota/layout de editor dedicado.
5.  A sidebar administrativa desaparece completamente.
6.  O editor ocupa a área útil do ecrã, com a sua própria toolbar,
    painel de estrutura/definições e preview.
7.  A ação "Sair" ou "Voltar aos temas" regressa à gestão de temas.

Não basta esconder a sidebar com CSS mantendo o layout antigo e os seus
espaços reservados. O editor deve usar um layout próprio, sem o shell
administrativo.

A rota exata deve respeitar a arquitetura atual do Medusa Admin e do
router existente. Não inventar um sistema de routing paralelo.

------------------------------------------------------------------------

## 9. Migração sem quebrar utilizadores

-   Preservar rotas existentes sempre que possível.
-   Se um destino for consolidado, manter redirect ou compatibilidade
    para links antigos.
-   Não remover permissões nem alterar a autorização de acesso.
-   Não mudar APIs, workflows ou modelos de dados para simplificar o
    menu.
-   Atualizar breadcrumbs, links internos, ações e estados ativos.
-   Confirmar que não existem páginas órfãs.
-   Rever a navegação em desktop, tablet e mobile.

------------------------------------------------------------------------

## 10. Processo obrigatório de auditoria

Criar uma matriz interna antes da implementação:

  -----------------------------------------------------------------------
  Rota atual        Capacidades reais Destino novo      Ação
  ----------------- ----------------- ----------------- -----------------
  Rota A            Capacidades       Grupo/página      Manter, mover,
                    confirmadas                         integrar ou
                                                        redirecionar

  -----------------------------------------------------------------------

Para cada possível duplicação, responder: - As duas páginas fazem
exatamente a mesma coisa? - Uma é apenas uma vista diferente da outra? -
Uma contém ações que a outra não tem? - Partilham os mesmos dados e
permissões? - Qual é o destino mais natural para o lojista? - É possível
consolidar sem perder capacidades?

Não decidir apenas pelo nome dos diretórios.

------------------------------------------------------------------------

## 11. Critérios de aceitação

-   A sidebar apresenta uma estrutura curta e previsível.
-   Cada capacidade tem um destino principal.
-   Não há entradas repetidas para a mesma tarefa.
-   Nenhuma funcionalidade útil foi eliminada.
-   Rotas e links internos funcionam.
-   Estados ativos e subrotas estão corretos.
-   Theme Editor abre num layout dedicado, sem sidebar administrativa.
-   Pesquisa e ações contextuais continuam disponíveis.
-   Layout responsivo e acessível.
-   Nenhum fluxo de negócio, permissão ou dado foi alterado apenas para
    mudar a navegação.

------------------------------------------------------------------------

## 12. Referências

-   Shopify --- Navigating the Shopify admin:
    https://help.shopify.com/en/manual/shopify-admin/shopify-admin-overview
-   Shopify --- Admin overview:
    https://help.shopify.com/en/manual/shopify-admin
-   Shopify --- Theme editor layout and features:
    https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview

A estrutura proposta é uma recomendação para a MyShop. Deve ser validada
contra as funcionalidades reais do repositório antes de mover ou
consolidar páginas.
