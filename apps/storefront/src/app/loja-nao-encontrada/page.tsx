import { ArrowRight, Buildings } from "@medusajs/icons"
import MyShopLogo from "@modules/common/components/myshop-logo"
import { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Loja não encontrada | MyShop Angola",
  description:
    "A loja que tentou aceder não existe, foi suspensa ou utiliza um endereço reservado da plataforma.",
}

export default async function StoreNotFoundPage(props: {
  searchParams?: Promise<{ slug?: string; reason?: string }>
}) {
  const search = props.searchParams ? await props.searchParams : {}
  const requestedSlug = search.slug?.trim()
  const reason = search.reason?.trim()

  const subtitle =
    reason === "reserved"
      ? `O endereço "/${requestedSlug}" é reservado pela plataforma MyShop e não pertence a nenhuma loja.`
      : requestedSlug
        ? `Não encontramos nenhuma loja ativa com o endereço "/${requestedSlug}". Verifique o nome digitado ou crie a sua própria loja.`
        : "A loja que tentou aceder não existe ou não está disponível neste momento."

  return (
    <main className="min-h-screen bg-[#FAF9F7] text-[#1A1C20] flex flex-col justify-between px-6 py-10">
      <div className="mx-auto w-full max-w-[1160px]">
        <Link
          href="/"
          className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]/30"
        >
          <MyShopLogo storeName="MyShop" size="md" />
        </Link>
      </div>

      <section className="mx-auto w-full max-w-lg py-16 text-center flex flex-col items-center gap-5">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.06)] text-[#1F2937]">
          <Buildings className="h-6 w-6" />
        </span>

        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#1A1C20]">
          Esta loja não existe
        </h1>

        <p className="text-base leading-relaxed text-[#5A606D] max-w-md">
          {subtitle}
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            data-testid="store-not-found-cta"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F2937] px-5 py-3 text-sm font-medium text-white hover:bg-[#111827] transition-colors"
          >
            <span>Ir para a Landing Page</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-[1160px] text-center text-xs text-[#9CA3AF]">
        MyShop Angola · Plataforma de Lojas Online
      </footer>
    </main>
  )
}
