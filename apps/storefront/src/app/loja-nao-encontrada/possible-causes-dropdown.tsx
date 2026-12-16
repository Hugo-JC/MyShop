"use client"

import { ArrowRight, ChevronDownMini } from "@medusajs/icons"
import Link from "next/link"
import { useState } from "react"

type PossibleCausesDropdownProps = {
  requestedSlug?: string
  reason?: string
}

export default function PossibleCausesDropdown({
  requestedSlug,
  reason,
}: PossibleCausesDropdownProps) {
  const hasUppercase = Boolean(requestedSlug && /[A-Z]/.test(requestedSlug))
  const lowerSuggestion = requestedSlug ? requestedSlug.toLowerCase() : null
  const [open, setOpen] = useState(
    reason === "uppercase" || hasUppercase
  )

  const causes = [
    {
      id: "uppercase-slug",
      title: "Uso de maiúsculas no slug ou endereço da loja",
      description:
        "No Painel Admin o nome exibido da loja pode usar maiúsculas (ex: CapShop), mas na URL e na pesquisa o slug aceita apenas letras minúsculas, números e hífens (ex: capshop).",
      highlighted: hasUppercase || reason === "uppercase",
      showLowercaseAction:
        Boolean(hasUppercase && lowerSuggestion) &&
        lowerSuggestion !== requestedSlug,
    },
    {
      id: "typo-name",
      title: "Slug ou nome da loja incorreto",
      description:
        "Confirme se o endereço foi escrito sem erros. Espaços e acentos do nome da loja são convertidos em hífen no endereço (ex: \"Mar Azul\" → /mar-azul).",
      highlighted: reason === "invalid" || reason === "missing",
      showLowercaseAction: false,
    },
    {
      id: "reserved-route",
      title: "Endereço reservado pela plataforma",
      description:
        "Nomes como /myshop, /admin, /lndpage ou /api são reservados pela MyShop e não podem ser usados como endereço de loja.",
      highlighted: reason === "reserved",
      showLowercaseAction: false,
    },
    {
      id: "suspended-or-draft",
      title: "Loja ainda não publicada ou suspensa",
      description:
        "O lojista pode ainda estar a configurar a vitrine no Painel Admin ou ter suspendido temporariamente o acesso público.",
      highlighted: false,
      showLowercaseAction: false,
    },
  ]

  return (
    <div className="w-full max-w-md text-left">
      <button
        type="button"
        data-testid="possible-causes-toggle"
        aria-expanded={open}
        aria-controls="possible-causes-panel"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3.5 text-sm font-medium text-[#1A1C20] shadow-[0_1px_4px_rgba(0,0,0,0.05)] hover:bg-[#F6F6F4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]/25"
      >
        <span>Possíveis causas (slug ou nome incorreto)</span>
        <ChevronDownMini
          className={`h-4 w-4 shrink-0 text-[#5A606D] transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id="possible-causes-panel"
          data-testid="possible-causes-panel"
          className="mt-2.5 rounded-2xl bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col gap-2.5"
        >
          {causes.map((cause) => (
            <div
              key={cause.id}
              className={`rounded-xl px-4 py-3 transition-colors ${
                cause.highlighted ? "bg-[#FEF7E6]" : "bg-[#F6F6F4]"
              }`}
            >
              <p className="text-xs font-semibold text-[#1A1C20]">
                {cause.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5A606D]">
                {cause.description}
              </p>
              {cause.showLowercaseAction && lowerSuggestion && (
                <div className="mt-2.5">
                  <Link
                    href={`/${encodeURIComponent(lowerSuggestion)}`}
                    data-testid="try-lowercase-slug-link"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F2937] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#111827] transition-colors"
                  >
                    <span>Tentar /{lowerSuggestion}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
