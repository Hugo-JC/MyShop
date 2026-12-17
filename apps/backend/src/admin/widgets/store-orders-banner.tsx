import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { CreditCard } from "@medusajs/icons"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"

const StoreOrdersBannerWidget = () => {
  return (
    <Container className="mb-4 rounded-2xl border-0 bg-white p-5 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F6F6F4] text-[#1A1C20]">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <Heading level="h2" className="text-sm font-semibold text-[#1A1C20]">
              Pedidos Multicaixa &amp; Referência AppyPay
            </Heading>
            <Text size="xsmall" className="mt-0.5 text-[#5A606D]">
              Para receber pagamentos reais em Kwanza (AOA), cada loja deve
              vincular uma conta e aplicação ativa na AppyPay.
            </Text>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/integrations">
            <Button size="small" variant="secondary" className="rounded-xl">
              Estado AppyPay &amp; WhatsApp
            </Button>
          </Link>
          <Link to="/myshop-hub">
            <Button
              size="small"
              className="rounded-xl bg-[#1F2937] text-white hover:bg-[#111827]"
            >
              Painel MyShop
            </Button>
          </Link>
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.list.before",
})

export default StoreOrdersBannerWidget
