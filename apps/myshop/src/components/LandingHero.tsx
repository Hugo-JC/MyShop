"use client"

import { ArrowRight } from "@medusajs/icons"
import { Button } from "@medusajs/ui"
import { motion, useReducedMotion } from "framer-motion"
import React, { useSyncExternalStore } from "react"
import { LANDING_MEDIA_ASSETS } from "../lib/media-assets"
import { LandingMediaFrame } from "./LandingMediaFrame"

type LandingHeroProps = {
  onStartMigration: () => void
}

const emptySubscribe = () => () => {}

export function LandingHero({ onStartMigration }: LandingHeroProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const prefersReducedMotion = useReducedMotion()
  const shouldAnimate = mounted && !prefersReducedMotion

  return (
    <section
      id="topo"
      className="relative overflow-hidden bg-gradient-to-b from-[#FAF9F7] via-[#FAF9F7] to-white pt-14 pb-20 sm:pt-20 sm:pb-28"
    >
      {/* Brilho atmosférico suave estilo Antigravity/Linear (sem quadrados nem grelhas) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.06)_0%,rgba(250,249,247,0)_70%)] blur-2xl"
      />

      <div className="relative mx-auto max-w-[1160px] px-5 sm:px-8">
        <motion.div
          key={shouldAnimate ? "hero-copy-enter" : "hero-copy-static"}
          initial={shouldAnimate ? { y: 8 } : false}
          animate={{ y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-3xl text-center"
        >
          <p className="text-[13px] font-medium text-[#6B7280]">
            Comércio online pensado para Angola · Kwanzas, Multicaixa Express e entregas locais
          </p>

          <h1 className="mt-4 text-[clamp(2.15rem,4.3vw,3.5rem)] font-semibold tracking-[-0.02em] leading-[1.12] text-[#1A1C20] text-balance">
            Transforme conversas no WhatsApp numa loja online que vende por si
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-[17px] leading-[1.68] text-[#5A606D] font-normal">
            Dê aos seus clientes uma experiência rápida e profissional para escolher tamanhos, pagar por Multicaixa Express ou Referência e receber em todo o país — sem precisar responder preços peça por peça.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              type="button"
              size="large"
              variant="primary"
              onClick={onStartMigration}
              data-testid="hero-primary-cta"
              className="w-full sm:w-auto h-12 px-7 rounded-xl bg-[#1F2937] text-white hover:bg-[#111827] border-0 shadow-[0_8px_20px_-6px_rgba(31,41,55,0.28)] text-sm font-medium inline-flex items-center justify-center gap-2 transition-all duration-200"
            >
              <span>Começar a minha loja</span>
              <ArrowRight className="w-4 h-4" />
            </Button>

            <a
              href="#vantagens"
              className="inline-flex h-12 items-center justify-center px-4 text-sm font-medium text-[#4B5563] hover:text-[#1A1C20] transition-colors whitespace-nowrap"
            >
              Ver porquê escolher a MyShop
            </a>
          </div>
        </motion.div>

        {/* Imagem principal orgânica sem caixa pesada nem bordas */}
        <motion.div
          key={shouldAnimate ? "hero-media-enter" : "hero-media-static"}
          initial={shouldAnimate ? { y: 12 } : false}
          animate={{ y: 0 }}
          transition={{ duration: 0.55, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="mt-14 sm:mt-16"
        >
          <LandingMediaFrame
            src={LANDING_MEDIA_ASSETS.heroStudio.src}
            alt={LANDING_MEDIA_ASSETS.heroStudio.alt}
            aspectClass="aspect-[16/9]"
            roundedClass="rounded-3xl"
          />

          <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 text-left">
            <div>
              <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-[#1A1C20] tabular-nums">
                24 horas
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#5A606D]">
                Loja aberta todos os dias, mesmo enquanto descansa à noite
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-[#1A1C20] tabular-nums">
                100% AOA
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#5A606D]">
                Preços, promoções e entregas calculados diretamente em Kwanza
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-[#1A1C20] tabular-nums">
                Até 48h
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#5A606D]">
                Apoio para organizar o seu catálogo inicial sem parar vendas
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-[#1A1C20] tabular-nums">
                Leve 3G/4G
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#5A606D]">
                Páginas rápidas que carregam bem nos dados móveis em Angola
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
