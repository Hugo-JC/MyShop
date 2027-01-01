"use client"

import { MagnifyingGlass, Minus, Plus, XMarkMini } from "@medusajs/icons"
import React, { useMemo, useState } from "react"
import {
  FAQ_CATEGORIES,
  FaqCategoryKey,
  LANDING_FAQ_ITEMS,
} from "../lib/migration-logic"

export function FaqSection() {
  const [selectedCategory, setSelectedCategory] =
    useState<FaqCategoryKey>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [openIds, setOpenIds] = useState<string[]>([LANDING_FAQ_ITEMS[0].id])

  const filteredItems = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()
    return LANDING_FAQ_ITEMS.filter((item) => {
      const matchesCategory =
        selectedCategory === "all" || item.category === selectedCategory
      if (!matchesCategory) {
        return false
      }
      if (!normalizedQuery) {
        return true
      }
      return (
        item.question.toLowerCase().includes(normalizedQuery) ||
        item.answer.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [selectedCategory, searchQuery])

  const allExpanded =
    filteredItems.length > 0 &&
    filteredItems.every((item) => openIds.includes(item.id))

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const toggleAllVisible = () => {
    if (allExpanded) {
      const visibleSet = new Set(filteredItems.map((i) => i.id))
      setOpenIds((prev) => prev.filter((id) => !visibleSet.has(id)))
    } else {
      setOpenIds((prev) => {
        const merged = new Set(prev)
        filteredItems.forEach((item) => merged.add(item.id))
        return Array.from(merged)
      })
    }
  }

  const handleCategoryChange = (key: FaqCategoryKey) => {
    setSelectedCategory(key)
    const firstMatch = LANDING_FAQ_ITEMS.find(
      (item) => key === "all" || item.category === key
    )
    if (firstMatch) {
      setOpenIds((prev) =>
        prev.includes(firstMatch.id) ? prev : [...prev, firstMatch.id]
      )
    }
  }

  const resetFilters = () => {
    setSelectedCategory("all")
    setSearchQuery("")
    setOpenIds([LANDING_FAQ_ITEMS[0].id])
  }

  return (
    <section id="faq" className="scroll-mt-20 bg-[#FAF9F7] py-20 sm:py-28">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-4 space-y-4">
            <p className="text-[13px] font-medium text-[#6B7280]">
              Perguntas frequentes
            </p>
            <h2 className="text-2xl sm:text-[34px] font-semibold tracking-[-0.02em] leading-[1.18] text-[#1A1C20] text-balance">
              Tudo esclarecido antes de começar
            </h2>
            <p className="text-sm sm:text-[15px] leading-[1.68] text-[#5A606D]">
              Filtre por tema ou pesquise diretamente sobre WhatsApp, entregas, rotas próprias ou planos.
            </p>

            {/* Pesquisa direta no FAQ */}
            <div className="pt-2">
              <label htmlFor="faq-search-input" className="sr-only">
                Pesquisar perguntas frequentes
              </label>
              <div className="relative flex items-center">
                <MagnifyingGlass className="w-4 h-4 text-[#6B7280] absolute left-3.5 pointer-events-none" />
                <input
                  id="faq-search-input"
                  type="text"
                  role="searchbox"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Pesquisar (ex: WhatsApp, planos, 3G)..."
                  data-testid="faq-search-input"
                  className="w-full h-11 pl-10 pr-9 rounded-xl bg-white text-xs sm:text-sm text-[#1A1C20] placeholder:text-[#9CA3AF] shadow-[0_2px_12px_-4px_rgba(24,24,27,0.05)] focus:outline-none focus:ring-2 focus:ring-[#1F2937]/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Limpar pesquisa do FAQ"
                    className="absolute right-2.5 inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#6B7280] hover:text-[#1A1C20]"
                  >
                    <XMarkMini className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {filteredItems.length > 0 && (
              <button
                type="button"
                onClick={toggleAllVisible}
                data-testid="faq-toggle-all"
                className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
              >
                {allExpanded
                  ? "Recolher todas as respostas"
                  : `Expandir todas (${filteredItems.length})`}
              </button>
            )}
          </div>

          <div className="lg:col-span-8 space-y-5">
            {/* Categorias interativas */}
            <div
              role="group"
              aria-label="Filtrar perguntas por categoria"
              className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl bg-white p-1.5 shadow-[0_2px_12px_-4px_rgba(24,24,27,0.04)]"
            >
              {FAQ_CATEGORIES.map((category) => {
                const active = selectedCategory === category.key
                return (
                  <button
                    key={category.key}
                    type="button"
                    onClick={() => handleCategoryChange(category.key)}
                    aria-pressed={active}
                    data-testid={`faq-category-${category.key}`}
                    className={`h-9 px-3.5 rounded-xl text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                      active
                        ? "bg-[#1F2937] text-white shadow-sm"
                        : "bg-transparent text-[#5A606D] hover:text-[#1A1C20]"
                    }`}
                  >
                    {category.label}
                  </button>
                )
              })}
            </div>

            {filteredItems.length === 0 ? (
              <div
                data-testid="faq-empty-state"
                className="rounded-2xl bg-white p-8 text-center shadow-[0_4px_24px_-10px_rgba(24,24,27,0.05)] space-y-3"
              >
                <p className="text-sm font-medium text-[#1A1C20]">
                  Nenhuma resposta encontrada para “{searchQuery}”.
                </p>
                <p className="text-xs text-[#6B7280]">
                  Limpe o filtro ou envie a sua dúvida diretamente pelo formulário abaixo.
                </p>
                <div className="pt-1 flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="h-9 px-4 rounded-xl bg-[#F6F6F4] hover:bg-[#EAEAE6] text-xs font-medium text-[#1A1C20] transition-colors"
                  >
                    Limpar filtros
                  </button>
                  <a
                    href="#comecar"
                    className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
                  >
                    Falar com a equipa →
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredItems.map((item) => {
                  const isOpen = openIds.includes(item.id)
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl transition-all duration-200 ${
                        isOpen
                          ? "bg-white shadow-[0_6px_24px_-10px_rgba(24,24,27,0.07)]"
                          : "bg-white/80 hover:bg-white"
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
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F6F6F4] text-[#374151]">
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
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
