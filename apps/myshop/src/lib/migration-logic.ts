export type CurrentChannelKey = "whatsapp" | "spreadsheet" | "generic_store"

export type MigrationImpactInput = {
  monthlyOrders: number
  averageTicketAOA: number
  currentChannel: CurrentChannelKey
}

export type MigrationImpactResult = {
  monthlyGMV: number
  hoursSavedPerMonth: number
  recoveredRevenueAOA: number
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
 * para uma loja online automatizada na MyShop.
 */
export function calculateMigrationImpact(
  input: MigrationImpactInput
): MigrationImpactResult {
  const safeOrders = Math.max(1, Math.min(10000, Math.round(input.monthlyOrders)))
  const safeTicket = Math.max(1000, Math.round(input.averageTicketAOA))
  const config = CHANNEL_MULTIPLIERS[input.currentChannel]

  const monthlyGMV = safeOrders * safeTicket
  const hoursSavedPerMonth = Math.max(
    1,
    Math.round((safeOrders * config.minutesSavedPerOrder) / 60)
  )
  const recoveredRevenueAOA = Math.round(monthlyGMV * config.recoveryRate)

  return {
    monthlyGMV,
    hoursSavedPerMonth,
    recoveredRevenueAOA,
    checkoutSpeedMultiplier: config.speedLabel,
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
    myshop: "Loja com a identidade visual e catálogo próprios da sua marca",
  },
  {
    criterion: "Pagamentos em Angola",
    whatsapp: "Envio manual de IBAN e conferência de PDFs por mensagem",
    marketplace: "Prazos longos de repasse e comissões por cada venda",
    myshop: "Multicaixa Express, Referência e pagamento na entrega",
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
    title: "Ative pagamentos e zonas de entrega",
    description:
      "Escolha receber por Multicaixa Express, Referência ou pagamento na entrega, e defina taxas simples para Maianga, Talatona, Kilamba ou províncias.",
    detail: "Sem códigos postais estrangeiros",
  },
  {
    step: "03",
    title: "Partilhe o link e venda sem parar",
    description:
      "Coloque o endereço da loja na bio do Instagram e nos seus estados do WhatsApp. Os clientes escolhem, pagam e recebem confirmação sozinhos.",
    detail: "Painel limpo para acompanhar cada envio",
  },
]

export type LandingFaqItem = {
  id: string
  question: string
  answer: string
}

export const LANDING_FAQ_ITEMS: LandingFaqItem[] = [
  {
    id: "faq-cartao-visa",
    question: "Preciso de cartão Visa em dólares ou conhecimentos técnicos para começar?",
    answer:
      "Não. Toda a experiência foi desenhada para comerciantes em Angola. Não precisa de configurar servidores, nem de cartões internacionais para lançar ou gerir a sua loja.",
  },
  {
    id: "faq-pagamentos",
    question: "Quais métodos de pagamento os meus clientes podem usar no checkout?",
    answer:
      "Os clientes podem finalizar compras com Multicaixa Express, Referência de Pagamento ou Pagamento na Entrega nas zonas que definir — eliminando a conferência manual de comprovativos.",
  },
  {
    id: "faq-provincias",
    question: "Consigo definir taxas de entrega diferentes para Luanda e outras províncias?",
    answer:
      "Sim. Pode configurar valores e prazos próprios para zonas como Maianga, Ingombota, Talatona, Kilamba, Viana ou Benfica, além de envio interprovincial para Benguela, Lubango, Huambo e Cabinda.",
  },
  {
    id: "faq-migracao",
    question: "Já vendo pelo Instagram e WhatsApp. Como trago os meus produtos?",
    answer:
      "Basta preencher o pedido no final desta página. A nossa equipa apoia na organização inicial das fotos, tamanhos, stock e preços em Kwanza para que comece sem interromper as vendas atuais.",
  },
  {
    id: "faq-3g",
    question: "A loja funciona bem para clientes com internet móvel mais lenta?",
    answer:
      "Sim. As páginas de produto e o carrinho são leves para abrir rapidamente em ligações 3G e 4G de telemóvel, onde acontece a grande maioria das compras em Angola.",
  },
  {
    id: "faq-atendimento",
    question: "E se o cliente ainda quiser tirar uma dúvida antes de pagar?",
    answer:
      "A loja reduz em mais de metade as perguntas repetitivas sobre preço e stock, porque tudo já fica visível. Para dúvidas específicas, o cliente continua a poder falar consigo diretamente.",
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
