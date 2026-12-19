# MyShop --- Design System do Admin

**Documento:** 01 --- Direção visual e sistema de design\
**Projeto:** MyShop\
**Âmbito:** Painel administrativo e componentes administrativos\
**Referência:** Shopify Polaris, com identidade própria MyShop\
**Estado:** Especificação de implementação

------------------------------------------------------------------------

## 1. Objetivo

Construir uma interface administrativa coesa, profissional, clara e
consistente. O painel deve transmitir confiança e eficiência
operacional, com uma linguagem visual contemporânea inspirada na clareza
do Shopify Admin, mas sem copiar a sua identidade.

A MyShop deve parecer um produto SaaS maduro. A interface não deve
parecer um template genérico, um dashboard de demonstração ou uma
coleção de componentes sem hierarquia.

### Princípios obrigatórios

1.  **Clareza antes de decoração.** Cada elemento visual deve ajudar a
    compreender, navegar ou executar uma tarefa.
2.  **Consistência transversal.** Mesmos padrões para títulos, ações,
    formulários, tabelas, filtros, estados e feedback.
3.  **Densidade equilibrada.** Mostrar informação suficiente sem tornar
    o painel apertado.
4.  **Hierarquia discreta.** Usar contraste, espaçamento e peso
    tipográfico; não depender de títulos gigantes ou cores fortes.
5.  **Acessibilidade.** Contraste legível, foco visível, controlos com
    nomes acessíveis e navegação por teclado.
6.  **Identidade MyShop.** Azul como cor de interação e destaque;
    superfícies neutras e tipografia limpa.
7.  **Compatibilidade Medusa.** Reutilizar tokens e componentes de
    `@medusajs/ui` sempre que possível.

------------------------------------------------------------------------

## 2. Direção visual

**Personalidade:** profissional, moderna, calma, precisa, confiável e
funcional.

**Referências de linguagem visual:** - Shopify Polaris: organização,
navegação, densidade e padrões operacionais. - Linear: contenção visual,
alinhamento, foco e qualidade dos detalhes. - MyShop: identidade azul,
contexto de comércio e simplicidade.

Não reproduzir logótipos, nomes, ícones proprietários, layouts pixel a
pixel ou outros elementos distintivos de terceiros.

### Evitar

-   Glassmorphism e transparências decorativas.
-   Gradientes usados apenas para ornamentação.
-   Sombras grandes ou em várias camadas.
-   Bordas em todos os elementos ao mesmo tempo.
-   Cartões dentro de cartões sem necessidade.
-   Raios excessivos, botões em formato de cápsula por todo o lado.
-   Ícones enormes, emojis como ícones funcionais ou ilustrações
    decorativas em excesso.
-   Texto em uppercase generalizado.
-   Fontes condensadas ou monoespaçadas para conteúdo comercial.
-   Animações longas, parallax ou movimentos que atrasem tarefas.
-   Azul saturado em grandes áreas de fundo.
-   Uma cor diferente para cada secção do menu.

------------------------------------------------------------------------

## 3. Paleta de cores

A paleta abaixo é a proposta de referência. Antes de alterar CSS, mapear
os tokens atuais de Medusa e o ficheiro
`apps/backend/src/admin/styles/shopify-theme.css`. Se já existirem
tokens semanticamente equivalentes, atualizar os seus valores em vez de
criar uma segunda camada de tokens.

### 3.1 Light mode

  ------------------------------------------------------------------------
  Token semântico                                Hex Uso
  --------------------- ---------------------------- ---------------------
  `admin-bg`                               `#F6F7F9` Fundo geral do
                                                     workspace

  `surface`                                `#FFFFFF` Painéis, menus,
                                                     tabelas e superfícies
                                                     principais

  `surface-subtle`                         `#F9FAFB` Áreas secundárias e
                                                     cabeçalhos de tabela

  `surface-hover`                          `#F3F5F8` Hover de linhas e
                                                     itens de navegação

  `surface-selected`                       `#EFF6FF` Seleção discreta com
                                                     contexto azul

  `text-primary`                           `#171B24` Títulos e conteúdo
                                                     principal

  `text-secondary`                         `#525D6B` Descrições e conteúdo
                                                     secundário

  `text-muted`                             `#778292` Metadados e
                                                     placeholders

  `border`                                 `#E4E7EC` Divisores e contornos

  `border-strong`                          `#D0D5DD` Contornos de
                                                     controlos e
                                                     separadores
                                                     relevantes

  `brand`                                  `#2563EB` Ação primária e
                                                     interação

  `brand-hover`                            `#1D4ED8` Hover de ações azuis

  `brand-active`                           `#1E40AF` Estado pressionado

  `brand-subtle`                           `#EFF6FF` Fundos de seleção e
                                                     realce

  `brand-border`                           `#BFDBFE` Contornos de seleção

  `success`                                `#15803D` Sucesso e estados
                                                     positivos

  `success-subtle`                         `#F0FDF4` Fundo de sucesso

  `warning`                                `#B45309` Atenção e estados
                                                     pendentes

  `warning-subtle`                         `#FFFBEB` Fundo de aviso

  `danger`                                 `#B42318` Erros e ações
                                                     destrutivas

  `danger-subtle`                          `#FEF3F2` Fundo de erro

  `info`                                   `#0369A1` Informação neutra

  `info-subtle`                            `#F0F9FF` Fundo informativo
  ------------------------------------------------------------------------

O azul `#2563EB` é uma proposta de cor de ação, não uma autorização para
pintar toda a interface de azul. A maior parte do painel deve continuar
neutra.

### 3.2 Dark mode

  Token semântico              Hex Uso
  -------------------- ----------- -------------------------
  `admin-bg`             `#111318` Fundo geral
  `surface`              `#191D24` Superfícies principais
  `surface-subtle`       `#202630` Superfícies secundárias
  `surface-hover`        `#252D38` Hover
  `surface-selected`     `#172B4D` Seleção azul discreta
  `text-primary`         `#F3F4F6` Texto principal
  `text-secondary`       `#C1C8D2` Texto secundário
  `text-muted`           `#8993A2` Metadados
  `border`               `#303846` Divisores
  `border-strong`        `#414C5C` Contornos fortes
  `brand`                `#60A5FA` Interação
  `brand-hover`          `#93C5FD` Hover
  `brand-active`         `#3B82F6` Pressionado
  `brand-subtle`         `#172B4D` Fundo de realce
  `success`              `#4ADE80` Sucesso
  `warning`              `#FBBF24` Aviso
  `danger`               `#F87171` Erro
  `info`                 `#38BDF8` Informação

As cores semânticas de estado devem ser ajustadas para manter contraste
no dark mode. Não basta inverter o fundo e manter os mesmos valores do
light mode.

### 3.3 Regras de aplicação

-   Cor azul: ação primária, links, foco, seleção ativa e indicadores de
    navegação.
-   Verde: sucesso real, pagamento confirmado ou operação concluída.
-   Amarelo/âmbar: pendência ou atenção que não representa falha.
-   Vermelho: erro, falha ou ação destrutiva.
-   Cinzento: estados neutros, inativos e informação secundária.
-   Nunca comunicar um estado apenas pela cor; incluir texto, ícone ou
    ambos.
-   Não usar `brand` como cor de todos os ícones.
-   Não usar cores de estado para decorar cards.
-   Não criar cores isoladas por página.

------------------------------------------------------------------------

## 4. Tipografia

### Família

Preferência: **Inter**. Usar apenas se já estiver disponível ou se puder
ser incluída sem dependência externa desnecessária. Caso contrário, usar
a stack de sistema:

``` css
font-family: Inter, ui-sans-serif, system-ui, -apple-system,
  BlinkMacSystemFont, "Segoe UI", sans-serif;
```

Não descarregar fontes de serviços externos em runtime sem necessidade.

### Escala tipográfica

  Token                         Tamanho   Peso Aplicação
  ----------------- ------------------- ------ -----------------------------
  `page-title`           24 px / 1.5rem    600 Título principal da página
  `section-title`          16 px / 1rem    600 Título de secção
  `card-title`         14 px / 0.875rem    600 Título de card
  `body`               14 px / 0.875rem    400 Texto de interface
  `body-medium`        14 px / 0.875rem    500 Labels e conteúdo destacado
  `small`               12 px / 0.75rem    400 Metadados e ajuda
  `button`            13 px / 0.8125rem    500 Botões
  `table`             13 px / 0.8125rem    400 Células de tabela

Regras: - Títulos de página moderados; não usar 32--40 px em páginas
operacionais. - Peso 400 para texto normal, 500 para ênfase moderada,
600 para títulos. - Reservar 700 para situações muito pontuais. - Usar
números tabulares (`font-variant-numeric: tabular-nums`) em valores,
datas, contagens e métricas. - Não usar uppercase como substituto de
hierarquia. - Texto de ajuda não deve ser tão pequeno que prejudique a
leitura.

------------------------------------------------------------------------

## 5. Espaçamento, dimensões e forma

Usar uma escala baseada em múltiplos de 4 px.

  Token          Valor
  ------------ -------
  `space-1`       4 px
  `space-2`       8 px
  `space-3`      12 px
  `space-4`      16 px
  `space-5`      20 px
  `space-6`      24 px
  `space-8`      32 px
  `space-10`     40 px
  `space-12`     48 px

Regras: - Padding de página desktop: 28--32 px; reduzir em ecrãs
menores. - Espaço entre título e conteúdo: 20--24 px. - Espaço entre
secções: 24--32 px. - Padding de cards: 16--20 px. - Altura de input e
botão normal: 36--40 px. - Altura de linha de tabela: 48--56 px,
conforme densidade. - Sidebar administrativa: largura aproximada de
240--256 px expandida; largura compacta apenas se já suportada. - Raio
normal: 8 px. - Raio de painéis maiores: 10--12 px. - Inputs: 6--8 px. -
Não aplicar radius elevado a todos os elementos.

Sombras: - Preferir bordas subtis. - Usar sombra leve apenas em menus,
popovers, dropdowns e elementos flutuantes. - Não criar sombras
decorativas em cada card.

------------------------------------------------------------------------

## 6. Componentes e padrões

### Page header

-   Título alinhado à esquerda.
-   Descrição curta e opcional.
-   Ação principal no lado direito.
-   Ações secundárias agrupadas num menu quando forem numerosas.
-   Breadcrumb apenas quando acrescentar contexto real.
-   Não repetir o nome da página em breadcrumb, título e card.

### Cards

-   Usar apenas para agrupar informação que pertence logicamente à mesma
    unidade.
-   Evitar card dentro de card.
-   KPI cards devem ter rótulo, valor e comparação contextual quando
    existir dado real.
-   Não inventar métricas ou comparações.

### Tabelas

-   Cabeçalho discreto, legível e alinhado.
-   Colunas numéricas alinhadas à direita.
-   Ações por linha num menu contextual, sem ocupar demasiada largura.
-   Pesquisa e filtros na mesma zona funcional.
-   Ordenação com indicação visual.
-   Seleção múltipla apenas quando existirem ações em lote.
-   Paginação ligada aos dados reais.
-   Estados vazios, carregamento e erro claramente definidos.
-   Em mobile, adaptar a tabela para scroll horizontal controlado ou
    linhas/cartões; não cortar informação crítica.

### Formulários

-   Labels acima dos campos.
-   Ajuda junto do campo que explica.
-   Erros próximos do campo correspondente.
-   Campos relacionados agrupados.
-   Separar secções longas com títulos e descrições.
-   Não usar placeholders como substituto de labels.

### Botões

-   Primário: azul sólido, uma ação principal por contexto.
-   Secundário: neutro com contorno discreto.
-   Terciário/ghost: ações de baixo peso visual.
-   Destrutivo: vermelho apenas quando a ação é realmente destrutiva.
-   Ícone + texto quando a ação não for universalmente reconhecível.
-   Ícone sozinho exige tooltip e nome acessível.

### Badges

-   Pequenos e discretos.
-   Texto curto e inequívoco.
-   Usar cores semânticas com parcimónia.
-   Não usar badges como decoração.

### Modais e drawers

-   Modal para confirmação ou tarefa curta.
-   Drawer para edição contextual que beneficia da continuidade da
    página.
-   Não colocar formulários longos num modal pequeno.
-   Confirmar ações irreversíveis e explicar o impacto.

### Empty states

-   Explicar o que está vazio.
-   Mostrar uma ação útil quando aplicável.
-   Não usar ilustração grande por defeito.
-   Não sugerir que ocorreu um erro quando simplesmente ainda não há
    dados.

### Loading e feedback

-   Skeleton para conteúdo com estrutura previsível.
-   Spinner apenas para ações curtas e localizadas.
-   Toast para confirmação breve.
-   Erro persistente deve ficar visível junto ao contexto afetado.
-   Desativar temporariamente botões durante operações para evitar
    duplicação.

------------------------------------------------------------------------

## 7. Ícones e microinterações

-   Usar Lucide, mantendo o mesmo conjunto e peso visual.
-   Tamanho normal: 16 px; navegação: 18 px; ações pequenas: 14--16 px.
-   Stroke consistente, normalmente 1.75--2.
-   Não misturar emojis, SVGs aleatórios e famílias de ícones
    diferentes.
-   Transições de 120--180 ms para hover, foco e abertura simples.
-   Usar `prefers-reduced-motion`.
-   Evitar animações de entrada repetitivas em todas as páginas.
-   Não animar dimensões de grandes áreas quando isso prejudicar a
    resposta da interface.

------------------------------------------------------------------------

## 8. Navegação e estados ativos

-   A navegação deve ter grupos claros, labels curtas e ícones
    consistentes.
-   Um único item ativo por nível.
-   O estado ativo deve usar fundo subtil e texto/ícone com contraste;
    evitar uma barra azul grossa e brilhante.
-   Hover não deve parecer seleção permanente.
-   Grupos expansíveis devem indicar o estado.
-   Não duplicar destinos em diferentes grupos sem uma razão de fluxo
    bem definida.
-   A pesquisa global deve ajudar a encontrar páginas e recursos sem
    criar uma segunda navegação concorrente.

------------------------------------------------------------------------

## 9. Responsividade e acessibilidade

### Breakpoints de referência

Usar os breakpoints já adotados no projeto quando existirem. Não criar
uma segunda convenção sem necessidade.

-   Desktop largo: layout completo e colunas amplas.
-   Laptop: reduzir espaçamentos e largura de painéis.
-   Tablet: sidebar colapsável e filtros adaptados.
-   Mobile: navegação compacta, formulários em coluna e tabelas
    adaptadas.

### Acessibilidade

-   Contraste WCAG AA como objetivo mínimo para texto normal.
-   Foco visível em links, botões, inputs, menus e controlos.
-   Estados não dependem apenas de cor.
-   Botões com `aria-label` quando só têm ícone.
-   Dialogs com foco controlado e possibilidade de fechar de forma
    acessível.
-   Áreas clicáveis confortáveis.
-   Ordem de tabulação coerente.
-   Não remover outlines sem fornecer substituto visível.

------------------------------------------------------------------------

## 10. Implementação técnica e compatibilidade

1.  Auditar os tokens de `@medusajs/ui` antes de alterar estilos.
2.  Reutilizar os tokens Medusa equivalentes, por exemplo:
    -   `bg-ui-bg-base`
    -   `bg-ui-bg-subtle`
    -   `bg-ui-bg-component`
    -   `bg-ui-bg-field`
    -   `text-ui-fg-base`
    -   `text-ui-fg-subtle`
    -   `text-ui-fg-muted`
    -   `text-ui-fg-interactive`
    -   `border-ui-border-base`
3.  Centralizar os tokens MyShop num único ponto de configuração
    compatível com a arquitetura atual.
4.  Não adicionar um segundo sistema global de cores paralelo.
5.  Não introduzir Tailwind global adicional se o dashboard Medusa já
    gerir a sua própria configuração.
6.  Verificar a ordem de carregamento de `shopify-theme.css`.
7.  Evitar seletores globais que atinjam o storefront ou o canvas de
    pré-visualização do Theme Editor.
8.  Garantir que o tema administrativo não altera o CSS da loja que está
    a ser editada.
9.  Manter light e dark mode funcionais.
10. Não alterar lógica de negócio para resolver um problema visual.

### Critério de aceitação

A mesma página deve parecer parte do mesmo produto em light e dark mode,
com cores, tipografia, espaçamento e estados consistentes. Não devem
existir valores de cor arbitrários repetidos por páginas quando um token
semântico pode resolver o caso.

------------------------------------------------------------------------

## 11. Referências

-   Shopify --- Theme editor layout and features:
    https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview
-   Shopify --- Theme editor:
    https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor
-   Shopify --- Admin navigation:
    https://help.shopify.com/en/manual/shopify-admin/shopify-admin-overview
-   Medusa UI: https://docs.medusajs.com/ui

Usar estas referências para compreender padrões, não para copiar a
implementação ou a identidade visual.
