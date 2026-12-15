"use client"

import { ArrowRight } from "@medusajs/icons"
import React from "react"
import { LANDING_MEDIA_ASSETS } from "../lib/media-assets"
import { LandingMediaFrame } from "./LandingMediaFrame"

export function MerchantProofSection() {
  return (
    <section className="bg-[#FAF9F7] py-20 sm:py-28">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="rounded-3xl bg-white p-7 sm:p-12 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <LandingMediaFrame
              src={LANDING_MEDIA_ASSETS.founderPortrait.src}
              alt={LANDING_MEDIA_ASSETS.founderPortrait.alt}
              aspectClass="aspect-square"
              roundedClass="rounded-2xl"
              className="max-w-md mx-auto lg:mx-0"
            />
          </div>

          <div className="lg:col-span-7 space-y-6">
            <p className="text-[13px] font-medium text-[#6B7280]">
              História de quem já migrou · Kizomba Atelier · Maianga, Luanda
            </p>

            <blockquote className="text-xl sm:text-[26px] font-medium tracking-[-0.015em] leading-[1.35] text-[#1A1C20] text-balance">
              “Antes perdíamos encomendas depois das 19h porque ninguém conseguia responder preços e tamanhos no WhatsApp. Hoje os clientes escolhem o tamanho na nossa loja, pagam por referência e recebem em Talatona no dia seguinte.”
            </blockquote>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#5A606D] pt-2">
              <div>
                <span className="font-semibold text-[#1A1C20]">
                  Nádia Domingos
                </span>{" "}
                · Fundadora, Kizomba Atelier
              </div>
              <span aria-hidden="true" className="hidden sm:inline text-[#D1D5DB]">
                ·
              </span>
              <div className="font-medium text-[#1F2937] tabular-nums">
                +62% pedidos concluídos fora do horário comercial em 90 dias
              </div>
            </div>

            <div className="pt-1">
              <a
                href="#comecar"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#1F2937] hover:text-[#111827] transition-colors"
              >
                <span>Criar a minha loja com apoio da equipa</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
