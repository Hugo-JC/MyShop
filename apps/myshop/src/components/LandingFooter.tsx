"use client"

import React from "react"
import { MyShopLogo } from "./MyShopLogo"

export function LandingFooter() {
  return (
    <footer className="bg-[#FAF9F7] text-[#5A606D]">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8 py-14">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-2.5 max-w-sm">
            <MyShopLogo size="sm" variant="lockup" tone="light" />
            <p className="text-xs leading-relaxed text-[#6B7280]">
              Lojas online pensadas para comerciantes e marcas independentes em Angola.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-7 text-xs font-medium text-[#4B5563]">
            <a href="#vantagens" className="hover:text-[#1A1C20] transition-colors">
              Vantagens
            </a>
            <a href="#como-funciona" className="hover:text-[#1A1C20] transition-colors">
              Como funciona
            </a>
            <a href="#simulador" className="hover:text-[#1A1C20] transition-colors">
              Simulador
            </a>
            <a href="#planos" className="hover:text-[#1A1C20] transition-colors">
              Planos
            </a>
            <a href="#faq" className="hover:text-[#1A1C20] transition-colors">
              FAQ
            </a>
            <a href="#comecar" className="hover:text-[#1A1C20] transition-colors">
              Criar loja
            </a>
          </div>
        </div>

        <div className="mt-10 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#9CA3AF]">
          <p>
            &copy; {new Date().getFullYear()} MyShop Angola. Todos os direitos reservados.
          </p>
          <p>Luanda · Benguela · Huíla · Huambo</p>
        </div>
      </div>
    </footer>
  )
}
