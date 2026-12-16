import { ArrowUpRightMini } from "@medusajs/icons"
import { Text } from "@modules/common/components/ui"
import { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Página não encontrada | MyShop",
  description: "A página ou loja solicitada não foi encontrada.",
}

export default function NotFound() {
  return (
    <div className="flex flex-col gap-4 items-center justify-center min-h-[calc(100vh-64px)] px-6 text-center bg-[#FAF9F7]">
      <h1 className="text-2xl-semi text-[#1A1C20]">
        Página ou loja não encontrada
      </h1>
      <p className="text-base text-[#5A606D] max-w-md">
        O endereço que tentou aceder não existe ou já não está disponível.
      </p>
      <Link
        className="inline-flex gap-x-2 items-center rounded-xl bg-[#1F2937] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#111827] transition-colors group"
        href="/"
      >
        <Text className="text-white">Ir para a Landing Page</Text>
        <ArrowUpRightMini className="group-hover:rotate-45 ease-in-out duration-150" />
      </Link>
    </div>
  )
}
