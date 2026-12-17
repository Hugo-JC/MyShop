"use client"

import Link from "next/link"
import { useEffect } from "react"

export default function StoreMainError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[MyShop] Transient storefront error:", error)
  }, [error])

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-6 py-16 bg-[#FAF9F7] text-[#1A1C20]">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.08)]">
        <p className="text-xs font-medium text-[#5A606D]">
          Ligação temporariamente ocupada
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#1A1C20]">
          Não foi possível carregar esta página agora
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#5A606D]">
          Ocorreu uma pausa momentânea ao sincronizar os dados da loja. Pode
          tentar novamente sem perder o seu carrinho ou favoritos.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center rounded-xl bg-[#1F2937] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#111827] cursor-pointer"
          >
            Recarregar loja
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl bg-[#F6F6F4] px-5 py-2.5 text-sm font-medium text-[#1A1C20] transition hover:bg-[#ECECE8]"
          >
            Ir para a Landing Page
          </Link>
        </div>
      </div>
    </main>
  )
}
