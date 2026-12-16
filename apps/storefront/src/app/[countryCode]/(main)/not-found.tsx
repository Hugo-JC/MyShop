import { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRightMini } from "@medusajs/icons"

export const metadata: Metadata = {
  title: "Página não encontrada | MyShop",
  description: "A página que procurou não foi encontrada nesta loja.",
}

export default function NotFound() {
  return (
    <div className="flex flex-col gap-4 items-center justify-center min-h-[calc(100vh-64px)] px-6 text-center">
      <h1 className="text-2xl-semi text-ui-fg-base">
        Página não encontrada
      </h1>
      <p className="text-small-regular text-ui-fg-subtle max-w-md">
        A página que tentou aceder não existe nesta loja.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F2937] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#111827] transition-colors"
      >
        <span>Ir para a Landing Page</span>
        <ArrowUpRightMini className="w-4 h-4" />
      </Link>
    </div>
  )
}
