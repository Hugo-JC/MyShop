export type CurrentChannelKey = "whatsapp" | "spreadsheet" | "generic_store"

export type MigrationImpactInput = {
  monthlyOrders: number
  averageTicketAOA: number
  currentChannel: CurrentChannelKey
  appypayEnabled?: boolean
}

export type MigrationImpactResult = {
  monthlyGMV: number
  hoursSavedPerMonth: number
  recoveredRevenueAOA: number
  annualRecoveredRevenueAOA: number
  checkoutSpeedMultiplier: string
  estimatedLaunchHours: number
}

const CHANNEL_MULTIPLIERS: Record<
  CurrentChannelKey,
  {
    minutesSavedPerOrder: number
    recoveryRate: number
    speedLabel: string
    migrationHours: number
  }
> = {
  whatsapp: {
    minutesSavedPerOrder: 14,
    recoveryRate: 0.24,
    speedLabel: "4.5x mais rápido",
    migrationHours: 24,
  },
  spreadsheet: {
    minutesSavedPerOrder: 11,
    recoveryRate: 0.19,
    speedLabel: "3.2x mais rápido",
    migrationHours: 36,
  },
  generic_store: {
    minutesSavedPerOrder: 6,
    recoveryRate: 0.14,
    speedLabel: "2.1x mais rápido",
    migrationHours: 48,
  },
}

/**
 * Calcula o impacto operacional real ao migrar uma operação comercial em Angola
 * para uma loja online automatizada na MyShop (com ou sem AppyPay ativo).
 */
export function calculateMigrationImpact(
  input: MigrationImpactInput
): MigrationImpactResult {
  const safeOrders = Math.max(1, Math.min(10000, Math.round(input.monthlyOrders)))
  const safeTicket = Math.max(1000, Math.round(input.averageTicketAOA))
  const appypayEnabled = input.appypayEnabled ?? true
  const config = CHANNEL_MULTIPLIERS[input.currentChannel]

  const monthlyGMV = safeOrders * safeTicket
  const minutesFactor = appypayEnabled ? 1 : 0.65
  const revenueFactor = appypayEnabled ? 1 : 0.6

  const hoursSavedPerMonth = Math.max(
    1,
    Math.round((safeOrders * config.minutesSavedPerOrder * minutesFactor) / 60)
  )
  const recoveredRevenueAOA = Math.round(
    monthlyGMV * config.recoveryRate * revenueFactor
  )

  return {
    monthlyGMV,
    hoursSavedPerMonth,
    recoveredRevenueAOA,
    annualRecoveredRevenueAOA: recoveredRevenueAOA * 12,
    checkoutSpeedMultiplier: appypayEnabled
      ? config.speedLabel
      : "2.0x mais rápido",
    estimatedLaunchHours: config.migrationHours,
  }
}

export type ComparisonTabKey = "whatsapp" | "marketplace" | "myshop"

export type ChannelComparisonRow = {
  criterion: string
  whatsapp: string
  marketplace: string
  myshop: string
}

export const ANGOLA_COMPARISON_ROWS: ChannelComparisonRow[] = [
  {
    criterion: "Presença da Marca",
    whatsapp: "Fotos perdidas no chat e link sem catálogo fixo",
    marketplace: "A sua marca compete lado a lado com outros vendedores",
    myshop: "Loja com endereço próprio, tema validado e catálogo da sua marca",
  },
  {
    criterion: "Pagamentos em Angola",
    whatsapp: "Envio manual de IBAN e conferência de PDFs por mensagem",
    marketplace: "Prazos longos de repasse e comissões por cada venda",
    myshop:
      "AppyPay (Multicaixa Express e Referência) + Pagamento na entrega",
  },
  {
    criterion: "Stock & Tamanhos",
    whatsapp: "Responder 'ainda tem M?' dezenas de vezes por dia",
    marketplace: "Atualização manual propensa a falhas entre canais",
    myshop: "Stock atualizado por cor e tamanho em tempo real",
  },
  {
    criterion: "Entrega em Angola",
    whatsapp: "Combinar taxa de estafeta bairro a bairro no chat",
    marketplace: "Tabelas rígidas fora da realidade dos municípios",
    myshop: "Regras claras para Luanda e envio para outras províncias",
  },
  {
    criterion: "Vendas fora de hora",
    whatsapp: "Clientes desistem à noite quando não há resposta imediata",
    marketplace: "Compra sem relação direta com a sua equipa",
    myshop: "Pedidos concluídos 24h por dia com notificação automática",
  },
]

export type HowItWorksStep = {
  step: string
  title: string
  description: string
  detail: string
}

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    step: "01",
    title: "Organize o seu catálogo em Kwanzas",
    description:
      "Envie as fotos, preços em AOA e variações (tamanhos, cores ou capacidade) a partir do seu WhatsApp Business, Instagram ou folha Excel.",
    detail: "Importação assistida em até 48 horas",
  },
  {
    step: "02",
    title: "Ligue a AppyPay e as zonas de entrega",
    description:
      "Conecte a sua conta e app da AppyPay para aceitar Multicaixa Express e Referência (ou ative Pagamento na Entrega) e defina taxas por município em Luanda e províncias.",
    detail: "Conta e app AppyPay necessários para pagamentos online",
  },
  {
    step: "03",
    title: "Partilhe o link e venda sem parar",
    description:
      "Coloque o endereço da loja (ex: /sua-marca) na bio do Instagram e nos estados do WhatsApp. Os clientes escolhem, pagam e recebem confirmação sozinhos.",
    detail: "Painel limpo para acompanhar cada envio",
  },
]

// ============================================================================
// PLANOS MYSHOP (Configuração base editável — ajuste preços e privilégios)
// ============================================================================
export type MyShopPlanId = "essencial" | "crescimento" | "escala"

export type MyShopPlanConfig = {
  id: MyShopPlanId
  name: string
  tagline: string
  badge?: string
  highlighted?: boolean
  // Valores de referência em Kwanza (AOA) — edite livremente conforme a sua tabela comercial
  monthlyPriceAOA: number | null
  annualMonthlyPriceAOA: number | null
  ctaLabel: string
  footnote: string
  features: string[]
}

export const MYSHOP_PLANS: MyShopPlanConfig[] = [
  {
    id: "essencial",
    name: "Essencial",
    tagline: "Para marcas a sair do WhatsApp e estruturar a primeira loja.",
    monthlyPriceAOA: 15000,
    annualMonthlyPriceAOA: 12000,
    ctaLabel: "Começar no Essencial",
    footnote: "Sem fidelização obrigatória · Cancele quando quiser",
    features: [
      "Loja online própria com endereço pelo nome da marca",
      "Até 50 produtos ativos com variantes de cor e tamanho",
      "Integração AppyPay (Multicaixa Express / Referência) + Pagamento na entrega",
      "Regras de envio para municípios de Luanda e províncias",
      "Carrinho persistente e apoio por WhatsApp em horário útil",
    ],
  },
  {
    id: "crescimento",
    name: "Crescimento",
    tagline: "O equilíbrio ideal para equipas que vendem todos os dias.",
    badge: "Mais escolhido",
    highlighted: true,
    monthlyPriceAOA: 32000,
    annualMonthlyPriceAOA: 25600,
    ctaLabel: "Escolher Crescimento",
    footnote: "Inclui apoio inicial para importar o catálogo",
    features: [
      "Tudo do plano Essencial incluído",
      "Até 300 produtos ativos e coleções ilimitadas",
      "Estúdio de Temas completo com pré-visualização antes de publicar",
      "Favoritos sincronizados para clientes e códigos promocionais",
      "Importação assistida de Excel/Instagram em até 48h",
    ],
  },
  {
    id: "escala",
    name: "Escala",
    tagline: "Para operações com alto volume, múltiplas lojas ou domínio próprio.",
    monthlyPriceAOA: 65000,
    annualMonthlyPriceAOA: 52000,
    ctaLabel: "Solicitar plano Escala",
    footnote: "Configuração guiada e suporte prioritário",
    features: [
      "Tudo do plano Crescimento incluído",
      "Catálogo e encomendas preparados para alto volume",
      "Domínio personalizado (.ao ou .com) e isolamento multi-loja dedicado",
      "Múltiplos utilizadores no Painel Admin e histórico de versões do tema",
      "Acompanhamento dedicado para migração e configuração AppyPay",
    ],
  },
]

export type FaqCategoryKey = "all" | "pagamentos" | "operacao" | "planos"

export type LandingFaqItem = {
  id: string
  category: Exclude<FaqCategoryKey, "all">
  question: string
  answer: string
}

export const FAQ_CATEGORIES: { key: FaqCategoryKey; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "pagamentos", label: "Pagamentos & AppyPay" },
  { key: "operacao", label: "Loja & Entregas" },
  { key: "planos", label: "Planos & Migração" },
]

export const LANDING_FAQ_ITEMS: LandingFaqItem[] = [
  {
    id: "faq-appypay",
    category: "pagamentos",
    question:
      "O que preciso para receber pagamentos por Multicaixa Express e Referência?",
    answer:
      "Para aceitar pagamentos online automáticos em Kwanza na sua loja, precisa de ter uma conta comercial ativa e uma aplicação (app) criada na AppyPay. Ao ligar as credenciais da AppyPay à sua loja MyShop, os clientes pagam por Multicaixa Express ou Referência sem precisar enviar comprovativos manualmente. Se preferir começar apenas com Pagamento na Entrega, pode ativar sem gateway externo.",
  },
  {
    id: "faq-cartao-visa",
    category: "pagamentos",
    question:
      "Preciso de cartão Visa em dólares ou conhecimentos técnicos para começar?",
    answer:
      "Não. Toda a experiência foi desenhada para comerciantes em Angola. Não precisa de configurar servidores nem de cartões internacionais para lançar ou gerir a sua loja.",
  },
  {
    id: "faq-rotas-isolamento",
    category: "operacao",
    question:
      "Como fica o endereço da minha loja e os meus dados ficam separados de outras lojas?",
    answer:
      "Quando cria a sua loja no Painel Admin e escolhe o nome da marca, o endereço público passa a usar o identificador da sua loja (por exemplo, /sua-marca). Cada loja tem catálogo, tema visual, carrinho, favoritos e encomendas totalmente isolados das restantes marcas na plataforma.",
  },
  {
    id: "faq-provincias",
    category: "operacao",
    question:
      "Consigo definir taxas de entrega diferentes para Luanda e outras províncias?",
    answer:
      "Sim. Pode configurar valores e prazos próprios para zonas como Maianga, Ingombota, Talatona, Kilamba, Viana ou Benfica, além de opções de envio interprovincial para Benguela, Lubango, Huambo e Cabinda.",
  },
  {
    id: "faq-3g",
    category: "operacao",
    question: "A loja funciona bem para clientes com internet móvel mais lenta?",
    answer:
      "Sim. As páginas de produto, favoritos e checkout são leves e otimizadas para abrir rapidamente em ligações 3G e 4G de telemóvel, onde acontece a maioria das compras em Angola.",
  },
  {
    id: "faq-planos",
    category: "planos",
    question:
      "Posso mudar de plano depois ou ajustar consoante as vendas crescem?",
    answer:
      "Sim. Pode começar no plano Essencial e evoluir para o Crescimento ou Escala a qualquer momento sem perder produtos, clientes nem encomendas. Os valores e privilégios finais podem ser ajustados conforme o volume da sua operação.",
  },
  {
    id: "faq-migracao",
    category: "planos",
    question: "Já vendo pelo Instagram e WhatsApp. Como trago os meus produtos?",
    answer:
      "Basta preencher o pedido no final desta página indicando o nome da marca e o seu WhatsApp. A nossa equipa apoia na organização inicial das fotos, tamanhos, stock e preços em Kwanza em até 48 horas, sem interromper as vendas atuais.",
  },
  {
    id: "faq-atendimento",
    category: "operacao",
    question: "E se o cliente ainda quiser tirar uma dúvida antes de pagar?",
    answer:
      "A loja reduz mais de metade das perguntas repetitivas sobre preço e stock, porque tudo já fica visível por cor e tamanho. Para dúvidas específicas ou pedidos especiais, o cliente continua a poder falar consigo diretamente.",
  },
]

export const ANGOLA_PROVINCE_OPTIONS = [
  "Luanda",
  "Benguela",
  "Huíla (Lubango)",
  "Huambo",
  "Cabinda",
  "Namibe",
  "Outra província",
]
