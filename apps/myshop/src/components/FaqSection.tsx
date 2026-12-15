"use client"

import { Minus, Plus } from "@medusajs/icons"
import React, { useState } from "react"
import { LANDING_FAQ_ITEMS } from "../lib/migration-logic"

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(LANDING_FAQ_ITEMS[0].id)

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id))
  }

  return (
    <section id="faq" className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-4 space-y-3">
            <p className="text-[13px] font-medium text-[#6B7280]">
              Perguntas frequentes
            </p>
            <h2 className="text-2xl sm:text-[34px] font-semibold tracking-[-0.02em] leading-[1.18] text-[#1A1C20] text-balance">
              Tudo esclarecido antes de começar
            </h2>
            <p className="text-sm sm:text-[15px] leading-[1.68] text-[#5A606D]">
              Respostas diretas às dúvidas mais comuns de comerciantes e marcas em Angola.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-3">
            {LANDING_FAQ_ITEMS.map((item) => {
              const isOpen = openId === item.id
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl transition-all duration-200 ${
                    isOpen
                      ? "bg-[#FAF9F7] shadow-[0_6px_24px_-10px_rgba(24,24,27,0.06)]"
                      : "bg-[#F6F6F4] hover:bg-[#F1F1EE]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    aria-expanded={isOpen}
                    aria-controls={`${item.id}-panel`}
                    data-testid={`faq-trigger-${item.id}`}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]/25 rounded-2xl"
                  >
                    <span className="text-sm sm:text-[15px] font-medium text-[#1A1C20]">
                      {item.question}
                    </span>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#374151] shadow-[0_1px_4px_rgba(0,0,0,0.05)]">
                      {isOpen ? (
                        <Minus className="w-4 h-4" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div
                      id={`${item.id}-panel`}
                      data-testid={`faq-panel-${item.id}`}
                      className="px-6 pb-5 pt-0.5 text-sm leading-[1.68] text-[#5A606D]"
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
