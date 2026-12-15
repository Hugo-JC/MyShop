import { MyShopLandingPage } from "@myshop/landing"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "MyShop Angola · Crie a sua loja online pronta para vender em Kwanza",
  description:
    "Saia do atendimento manual no WhatsApp e Instagram. Tenha a sua loja online em Angola com catálogo organizado, Multicaixa Express, Referência e entregas por província.",
}

/**
 * Rota dedicada da Landing Page (/lndpage).
 */
export default function LandingPageRoute() {
  return <MyShopLandingPage />
}
