"use client"

import { ArrowRight, BarsThree, XMark } from "@medusajs/icons"
import { Button } from "@medusajs/ui"
import React, { useState } from "react"
import { MyShopLogo } from "./MyShopLogo"

type LandingTopBarProps = {
  onPrimaryAction?: () => void
}

const NAV_ITEMS = [
  { label: "Vantagens", href: "#vantagens" },
  { label: "Como funciona", href: "#como-funciona" },
  { label: "Simulador", href: "#simulador" },
  { label: "Planos", href: "#planos" },
  { label: "FAQ", href: "#faq" },
]

export function LandingTopBar({ onPrimaryAction }: LandingTopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  const scrollToStart = () => {
    setMobileOpen(false)
    if (onPrimaryAction) {
      onPrimaryAction()
      return
    }
    const target = document.getElementById("comecar")
    target?.scrollIntoView({ behavior: "smooth" })
  }

  return (
    <header className="sticky top-0 z-50 w-full bg-[#FAF9F7]/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zona 1: Logotipo oficial (md = ícone 28px + wordmark 17px) */}
        <a
          href="#topo"
          className="inline-flex items-center whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]/30"
        >
          <MyShopLogo size="md" variant="lockup" tone="light" />
        </a>

        {/* Zona 2: 4 links suaves em linha única */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[14px] font-normal text-[#5A606D] hover:text-[#1A1C20] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zona 3: 1 ação primária */}
        <div className="flex items-center gap-3 shrink-0">
          <Button
            type="button"
            variant="primary"
            size="base"
            onClick={scrollToStart}
            data-testid="topbar-cta"
            className="hidden sm:inline-flex items-center gap-1.5 bg-[#1F2937] text-white hover:bg-[#111827] border-0 shadow-none whitespace-nowrap shrink-0 px-4 py-2 rounded-xl text-[13px] font-medium transition-colors duration-150"
          >
            <span>Criar a minha loja</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
            className="inline-flex md:hidden h-11 w-11 items-center justify-center rounded-xl bg-white/80 text-[#1A1C20] shadow-[0_1px_4px_rgba(0,0,0,0.06)] hover:bg-white transition-colors"
          >
            {mobileOpen ? (
              <XMark className="w-5 h-5" />
            ) : (
              <BarsThree className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Menu Mobile */}
      {mobileOpen && (
        <div className="bg-[#FAF9F7]/95 backdrop-blur-lg px-5 py-4 md:hidden shadow-[0_12px_28px_-12px_rgba(0,0,0,0.08)]">
          <nav aria-label="Menu mobile" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex h-11 items-center text-sm font-medium text-[#374151] hover:text-[#1A1C20] px-3 rounded-xl hover:bg-white/70 transition-colors"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-3">
              <Button
                type="button"
                variant="primary"
                onClick={scrollToStart}
                className="w-full h-11 bg-[#1F2937] text-white hover:bg-[#111827] border-0 shadow-none justify-center rounded-xl text-sm font-medium"
              >
                <span>Criar a minha loja</span>
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
