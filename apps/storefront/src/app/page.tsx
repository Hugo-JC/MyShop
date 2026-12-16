import { MyShopLandingPage } from "@myshop/landing"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "MyShop Angola · Crie a sua loja online pronta para vender em Kwanza",
  description:
    "Saia do atendimento manual no WhatsApp e Instagram. Tenha a sua loja online em Angola com catálogo organizado, Multicaixa Express, Referência e entregas por província.",
}

/**
 * Rota principal (/) para myshop.ao e localhost:3000 exibindo a Landing Page da MyShop.
 */
export default function RootLandingPage() {
  return <MyShopLandingPage />
}
