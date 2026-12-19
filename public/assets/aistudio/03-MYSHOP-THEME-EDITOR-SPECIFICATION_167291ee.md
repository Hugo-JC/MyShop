# MyShop --- Especificação do Theme Editor

**Documento:** 03 --- Editor visual dedicado de temas\
**Projeto:** MyShop\
**Âmbito:** Gestão e personalização visual da loja\
**Referência de UX:** Shopify Theme Editor\
**Estado:** Especificação funcional e técnica para implementação

------------------------------------------------------------------------

## 1. Objetivo

Transformar a personalização de temas num ambiente de trabalho completo,
dedicado e utilizável. O editor deve permitir que um lojista personalize
a sua loja através de uma pré-visualização real, controlos claros e uma
estrutura de secções e blocos.

O objetivo não é criar uma página administrativa com vários controlos. É
criar uma experiência de edição visual coerente, na qual a loja é o foco
principal.

### Decisão de produto obrigatória

Quando o utilizador clicar em **Personalizar** na página de Temas:

-   Deve sair do layout administrativo normal.
-   A sidebar principal do admin deve desaparecer.
-   O editor deve ocupar a viewport.
-   O editor deve apresentar a sua própria barra superior e os seus
    próprios painéis.
-   A pré-visualização deve mostrar a loja real com o tema selecionado.
-   O utilizador deve poder editar a estrutura e as definições sem sair
    do editor.
-   Deve existir uma forma clara de sair e regressar à gestão de temas.

**Não manter a sidebar administrativa aberta ao lado do Theme Editor.**
A navegação do editor é independente e orientada à personalização.

------------------------------------------------------------------------

## 2. Referência Shopify: padrões a reproduzir conceptualmente

A documentação oficial da Shopify descreve um editor com: - Menu
superior para alternar entre estrutura, definições globais e app
embeds. - Identificação do tema e seletores de contexto/template. -
Sidebar com árvore de secções e blocos. - Painel de definições do
elemento selecionado. - Janela de pré-visualização que reflete as
alterações. - Preview desktop/mobile. - Preview inspector para
selecionar elementos diretamente na loja. - Undo/redo e Save. - Painéis
recolhíveis para maximizar a pré-visualização.

A MyShop deve adaptar estes padrões à sua arquitetura e ao seu Theme
Engine. Não copiar identidade visual, código, nomes proprietários ou
assets da Shopify.

Referências oficiais: - Layout e funcionalidades:
https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview -
Theme Editor:
https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor -
Secções e blocos:
https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks -
Definições globais do tema:
https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/theme-settings -
Preview inspector:
https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/preview-inspector -
Boas práticas técnicas:
https://shopify.dev/docs/storefronts/themes/best-practices/editor

------------------------------------------------------------------------

## 3. Estrutura geral do editor

### Layout desktop

``` text
┌─────────────────────────────────────────────────────────────────────────────┐
│ Voltar │ Tema / Loja │ Página: Início ▼ │ Desktop │ Undo │ Redo │ Preview │ Guardar │
├──────────────┬──────────────────────────────┬────────────────────────────────┤
│ Navegação   │ Estrutura / Definições       │                                │
│ do editor   │                              │       Pré-visualização         │
│             │ Header                       │                                │
│ Estrutura   │  ├─ Announcement bar         │       Loja renderizada         │
│ Tema        │  ├─ Header                    │       em contexto real         │
│ Integrações │                              │                                │
│             │ Template                     │                                │
│             │  ├─ Hero                      │                                │
│             │  ├─ Coleção em destaque      │                                │
│             │  └─ Newsletter               │                                │
│             │                              │                                │
│             │ Footer                       │                                │
└─────────────┴──────────────────────────────┴────────────────────────────────┘
```

Este diagrama é conceptual. A largura e posição dos painéis devem
adaptar-se ao ecrã.

### Barra superior

Elementos recomendados: 1. **Voltar aos temas** --- sai do editor e
regressa à gestão de temas. 2. Nome do tema e, se necessário, nome da
loja atual. 3. Seletor de página/template --- Início, Produto, Coleção,
Página, Carrinho e outros templates realmente suportados. 4. Seletor de
viewport --- Desktop, Tablet e Mobile, se suportados. 5. Undo e Redo. 6.
Alternar preview inspector. 7. Abrir preview externo, quando disponível.
8. Indicador de estado --- Guardado, Alterações por guardar, A guardar,
Erro. 9. Botão **Guardar**. 10. Ação **Publicar** apenas se a
arquitetura de publicação existente suportar esta operação e com
confirmação explícita.

A barra deve ser compacta, com hierarquia clara. Não colocar dezenas de
ícones sem rótulo ou tooltip.

### Navegação interna do editor

Criar três modos principais, se as capacidades correspondentes
existirem:

-   **Estrutura:** secções, blocos e ordem da página atual.
-   **Definições do tema:** cores, tipografia, layout, botões, elementos
    globais e outras definições suportadas pelo tema.
-   **Integrações:** app embeds ou integrações visuais que o Theme
    Engine realmente suporte.

Não mostrar modos vazios ou botões que não fazem nada. Se app embeds
ainda não existirem, não simular uma funcionalidade; deixar a
arquitetura preparada e ocultar o modo até estar funcional.

------------------------------------------------------------------------

## 4. Painel de estrutura

A árvore deve representar a estrutura da página/template selecionado.

### Organização

-   Agrupar secções globais, como Header e Footer, quando o tema as
    suportar.
-   Separar a estrutura específica do template.
-   Mostrar secções numa árvore simples.
-   Mostrar blocos indentados dentro da respetiva secção.
-   Permitir expandir/recolher grupos.
-   Identificar o elemento selecionado.
-   Mostrar estado oculto/desativado sem ambiguidade.

### Ações de secções

Quando suportadas: - Selecionar. - Adicionar. - Reordenar por drag and
drop. - Duplicar. - Ocultar/mostrar. - Remover. - Abrir definições.

### Ações de blocos

Quando suportadas: - Selecionar. - Adicionar. - Reordenar dentro da
secção. - Duplicar. - Ocultar/mostrar. - Remover. - Abrir definições.

### Adicionar secção/bloco

-   Botão claramente identificado.
-   Picker com pesquisa, categorias e descrição curta.
-   Mostrar apenas secções/blocos compatíveis com o template e com o
    Theme Engine.
-   Indicar quando um limite real de elementos foi atingido.
-   Depois de adicionar, selecionar o novo elemento e abrir as suas
    definições.
-   Não inserir elementos fictícios ou sem renderização funcional.

### Drag and drop

-   Feedback visual claro do local de destino.
-   Não permitir posições inválidas.
-   Manter a ordem após guardar e recarregar.
-   Disponibilizar alternativa acessível por teclado ou ações "Mover
    para cima/baixo".
-   Não depender exclusivamente de drag and drop.

------------------------------------------------------------------------

## 5. Painel de definições

O painel de definições deve adaptar-se ao elemento selecionado.

### Sem elemento selecionado

Mostrar uma orientação curta para selecionar uma secção ou abrir as
definições globais.

### Secção selecionada

Mostrar: - Nome e tipo de secção. - Campos realmente suportados. -
Controlos agrupados por categoria. - Opções de visibilidade quando
aplicáveis. - Ações secundárias da secção.

### Bloco selecionado

Mostrar: - Nome e tipo de bloco. - Campos disponíveis para aquele
tipo. - Controlos específicos. - Ações do bloco.

### Controlos possíveis

Apenas implementar controlos que tenham suporte real no
schema/configuração do tema: - Texto e rich text limitado. - Imagem e
media picker. - Links. - Seleção de produtos e coleções. - Cor. -
Tipografia. - Espaçamento e alinhamento. - Toggle. - Select. - Número e
range. - Proporção de imagem. - Opções de layout.

Não apresentar controlos que alteram apenas o estado local sem refletir
no tema persistido.

### Definições globais do tema

Organizar por grupos, conforme o schema real: - Identidade da marca:
logo e favicon. - Cores e paletas. - Tipografia. - Layout e largura de
conteúdo. - Botões e campos. - Cabeçalho e navegação. - Rodapé. - Cartão
de produto e elementos globais. - Outras opções realmente suportadas.

As definições globais devem afetar o tema inteiro, enquanto as
definições de secções/blocos devem afetar apenas o elemento
correspondente. Esta distinção precisa de ser clara na interface.

------------------------------------------------------------------------

## 6. Pré-visualização da loja

A pré-visualização é o elemento central do editor.

### Requisitos funcionais

-   Mostrar a loja com o tema e os dados corretos.
-   Atualizar quando o utilizador altera uma definição.
-   Atualizar quando adiciona, remove ou move uma secção.
-   Refletir o template selecionado.
-   Suportar viewport desktop e mobile; tablet se implementado.
-   Permitir navegar na pré-visualização sem perder o contexto do
    editor.
-   Exibir estado de carregamento e erros de renderização.
-   Não mostrar conteúdo de outra loja/tenant.
-   Não misturar CSS do painel administrativo com CSS do storefront.

### Preview inspector

Criar um modo de inspeção que permita selecionar secções/blocos
diretamente na pré-visualização.

Comportamento esperado: 1. O utilizador ativa o inspector. 2. Elementos
editáveis ficam identificáveis com contornos subtis ao passar o cursor.
3. Ao clicar num elemento, o editor seleciona a secção ou bloco
correspondente. 4. O painel de definições abre para esse elemento. 5. O
elemento selecionado fica realçado de forma inequívoca. 6. O utilizador
pode desligar o inspector para navegar normalmente na loja.

O inspector não deve bloquear permanentemente os links ou a interação
normal da loja. Deve existir uma forma clara de alternar entre
selecionar elementos e navegar como cliente.

### Integração técnica

-   Preferir reutilizar o renderer real do storefront/Theme Engine.
-   Se for usado iframe, estabelecer comunicação controlada entre editor
    e preview.
-   Validar origem e mensagens recebidas.
-   Definir mensagens tipadas para seleção, alteração de estado,
    navegação e erros.
-   Não usar `postMessage` sem validar origem e formato.
-   Evitar recarregar toda a página a cada alteração.
-   Isolar estilos do admin e do storefront.
-   Evitar manipular DOM interno de forma frágil.
-   Não criar uma segunda implementação do storefront apenas para a
    pré-visualização.

------------------------------------------------------------------------

## 7. Templates e navegação entre páginas

O seletor de template deve permitir escolher páginas que o tema
realmente suporta.

Exemplos possíveis: - Página inicial. - Produto. - Coleção. - Página
informativa. - Carrinho. - Pesquisa. - Blog/artigo, se suportado.

Regras: - A lista deve vir da configuração real do tema. - Não mostrar
templates inexistentes. - Ao mudar de template, carregar a estrutura
correspondente. - Manter as alterações não guardadas ou avisar antes de
descartá-las. - Mostrar o nome do template atual. - Distinguir template
de recurso: o template de produto é diferente de um produto específico.

Se o preview permitir escolher um produto ou coleção de exemplo, usar
dados reais da loja ou dados de preview explicitamente identificados.
Não inventar dados comerciais e apresentá-los como reais.

------------------------------------------------------------------------

## 8. Guardar, publicar e histórico

Estas operações não podem ser confundidas.

### Guardar

-   Persiste as alterações no tema em edição.
-   Não deve publicar automaticamente o tema, salvo se o comportamento
    atual do sistema já for explicitamente esse e estiver documentado.
-   Mostrar estado de gravação.
-   Impedir perda silenciosa de alterações.
-   Lidar com falhas de rede e permitir nova tentativa.

### Publicar

-   Ação separada de Guardar.
-   Só disponível se o sistema de publicação existente suportar o fluxo.
-   Mostrar qual tema/versão será publicado.
-   Pedir confirmação explícita.
-   Informar o resultado da operação.
-   Não publicar silenciosamente ao sair.

### Alterações não guardadas

-   Indicador visível.
-   Ao sair, trocar de template ou mudar de tema, avisar se existirem
    alterações não guardadas.
-   Permitir guardar, descartar ou cancelar a navegação.
-   Não descartar automaticamente.

### Undo e Redo

-   Registar alterações relevantes da sessão.
-   Reverter/refazer valores, adições, remoções e reordenações.
-   Atualizar preview e painel.
-   Desativar os controlos quando não houver histórico.
-   Definir claramente se o histórico é apenas da sessão ou persistente.
-   Não simular undo/redo com botões sem efeito.

------------------------------------------------------------------------

## 9. Gestão de temas fora do editor

A página de Temas continua a pertencer ao admin normal.

Deve permitir, conforme as capacidades existentes: - Ver temas
disponíveis. - Identificar tema publicado e tema em rascunho. - Abrir
Personalizar. - Pré-visualizar. - Duplicar ou criar cópia de segurança,
se suportado. - Publicar ou despublicar, se suportado. - Ver informações
e ações do tema.

O botão **Personalizar** deve abrir o editor dedicado. A página de
gestão não deve tentar conter todos os controlos de personalização.

------------------------------------------------------------------------

## 10. Responsividade do editor

### Desktop largo

-   Barra superior fixa.
-   Painel de navegação/estrutura à esquerda.
-   Preview central com a maior área possível.
-   Painel de definições separado quando houver espaço.
-   Permitir recolher os painéis.

### Laptop e ecrãs médios

-   Usar um painel lateral principal de cada vez: estrutura ou
    definições.
-   Preview continua visível.
-   Não comprimir a pré-visualização até ficar inutilizável.
-   Permitir recolher painel.

### Mobile

-   Não tentar enfiar três colunas numa viewport pequena.
-   Usar navegação por etapas/painéis ou bottom sheets.
-   Preview e controlos devem continuar acessíveis.
-   Drag and drop deve ter alternativas.
-   Garantir que os botões Guardar e Sair permanecem acessíveis.

Os breakpoints devem ser definidos após testar a interface real; não
copiar cegamente um limite de largura da Shopify.

------------------------------------------------------------------------

## 11. Estados e tratamento de erros

Implementar estados reais: - Carregamento inicial. - Tema
indisponível. - Template sem secções. - Secção sem definições. - Erro ao
carregar preview. - Erro ao guardar. - Alterações não guardadas. -
Guardado. - Publicação em curso. - Publicação concluída. - Publicação
falhada. - Sem permissão. - Conflito de edição, se houver concorrência.

Cada estado deve ter mensagem clara e ação seguinte quando possível.

------------------------------------------------------------------------

## 12. Arquitetura e integração com o projeto existente

Antes de implementar, o agente deve inspecionar: -
`apps/backend/src/admin/routes/themes/` - `apps/backend/src/admin/` -
Componentes do Theme Engine. - Registry de secções e blocos. - Schema de
definições. - Persistência de configurações. - Sistema de preview. -
Sistema de publicação. - Rotas e permissões. -
`docs/design/Admin/README.md` - `docs/design/Admin/tokens.md` -
`AGENTS.md`

O repositório já tem um Theme Engine e uma direção de editor anterior. A
implementação deve **evoluir e integrar o sistema existente**, não criar
um editor paralelo.

### Regras técnicas

-   Preservar multi-tenancy e isolamento por loja.
-   Usar a loja e o tema selecionados no contexto autenticado.
-   Validar permissões no backend, não apenas esconder botões.
-   Validar dados de configuração antes de persistir.
-   Não permitir que uma loja altere o tema de outra.
-   Não expor secrets no frontend.
-   Não introduzir dependências pagas.
-   Não instalar serviços pagos ou criar despesas.
-   Não adicionar Redis como requisito sem decisão arquitetural
    explícita.
-   Preservar PostgreSQL como persistência principal já definida.
-   Respeitar a stack e as convenções do repositório.
-   Usar componentes Medusa para o admin quando apropriado.
-   Manter o CSS do preview isolado do CSS do admin.

### Modelo mental de dados

O editor deve trabalhar com entidades reais equivalentes a: - Theme. -
Theme version/draft, se já existir. - Template. - Section. - Block. -
Global theme settings. - Section/block settings. - Preview context. -
Change history/session.

Estes nomes são conceitos, não uma ordem para criar tabelas novas.
Reutilizar os modelos e schemas atuais sempre que possível. Só criar
novas estruturas depois de provar que as atuais não suportam os
requisitos.

------------------------------------------------------------------------

## 13. Segurança, isolamento e integridade

-   Todas as operações devem respeitar o tenant atual.
-   O backend deve validar tema, loja, template e permissões.
-   Não confiar em IDs enviados pelo browser sem validação.
-   Validar o schema de cada definição.
-   Sanitizar conteúdo rich text conforme o renderer atual.
-   Validar URLs e recursos externos.
-   Evitar execução de código arbitrário através de campos de
    configuração.
-   Não permitir que o editor administrativo injete CSS global na
    aplicação.
-   Não expor dados privados no preview público.
-   Preview não publicado deve exigir contexto/token seguro e
    temporário, se for acessível fora da sessão autenticada.
-   Não colocar credenciais no iframe ou em parâmetros públicos.

------------------------------------------------------------------------

## 14. Plano de implementação autónoma

O agente deve trabalhar de ponta a ponta, sem pedir aprovação para cada
decisão visual ou detalhe reversível.

### Pode decidir e implementar autonomamente

-   Layout e hierarquia do editor.
-   Espaçamentos, tipografia e cores conforme o Design System.
-   Componentes internos e estados visuais.
-   Melhorias reversíveis de UX.
-   Responsividade.
-   Refactors locais necessários para integrar o editor.
-   Testes e correções dentro do âmbito.

### Deve pausar apenas se

-   Uma operação puder apagar dados existentes.
-   For necessário alterar uma decisão arquitetural consolidada.
-   For necessário ativar serviço pago ou gerar despesa.
-   Existir risco real para dados de lojistas, autenticação ou
    isolamento multi-tenant.
-   Uma funcionalidade depender de uma decisão de produto que não possa
    ser inferida com segurança.

Não pedir autorização para escolher entre dois espaçamentos, nomes de
classes ou variantes de botão.

------------------------------------------------------------------------

## 15. Critérios de aceitação --- editor utilizável

O trabalho só está concluído quando:

### Navegação e layout

-   [ ] Personalizar abre uma experiência dedicada.
-   [ ] A sidebar administrativa não aparece no editor.
-   [ ] Existe ação funcional para regressar à gestão de temas.
-   [ ] A toolbar e os painéis adaptam-se ao ecrã.

### Estrutura

-   [ ] A árvore reflete o template real.
-   [ ] É possível selecionar secções e blocos.
-   [ ] Adicionar, remover, duplicar, ocultar e reordenar funcionam
    quando suportados.
-   [ ] As alterações persistem após recarregar.

### Definições

-   [ ] Definições globais e locais estão separadas.
-   [ ] Cada controlo altera o tema real.
-   [ ] Os valores persistem e são validados.
-   [ ] Não existem controlos decorativos sem ação.

### Preview

-   [ ] A pré-visualização usa o renderer real.
-   [ ] As alterações aparecem sem reload total desnecessário.
-   [ ] Desktop e mobile funcionam.
-   [ ] O inspector seleciona o elemento correto.
-   [ ] CSS administrativo não contamina o storefront.

### Estado e persistência

-   [ ] Guardar funciona e apresenta feedback.
-   [ ] Alterações não guardadas são protegidas.
-   [ ] Undo/redo funcionam ou ficam claramente indisponíveis até
    estarem implementados.
-   [ ] Publicar é separado de Guardar e respeita o fluxo existente.

### Qualidade

-   [ ] Isolamento multi-tenant validado.
-   [ ] Permissões verificadas no backend.
-   [ ] Sem dados fictícios apresentados como reais.
-   [ ] Sem dependências pagas ou serviços novos não autorizados.
-   [ ] TypeScript, lint, build e testes relevantes passam.
-   [ ] Testado visualmente em desktop, laptop, tablet e mobile.

**Não declarar o editor 100% funcional apenas porque a página abre ou o
build passa.** Cada controlo visível deve executar a operação que
promete.

------------------------------------------------------------------------

## 16. Entrega obrigatória do agente

No fim, apresentar: 1. Resumo da arquitetura encontrada. 2.
Funcionalidades existentes que foram reutilizadas. 3. Funcionalidades
implementadas. 4. Ficheiros criados e alterados. 5. Rotas e fluxo de
navegação. 6. Como funciona a persistência e o preview. 7. Testes
executados e respetivos resultados. 8. Limitações reais que
permaneceram. 9. Confirmação de que não foram introduzidos custos ou
serviços pagos.

Não esconder funcionalidades incompletas atrás de uma interface
visualmente convincente.
