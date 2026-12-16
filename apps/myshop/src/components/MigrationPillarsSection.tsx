"use client"

import {
  CreditCard,
  RocketLaunch,
  Sparkles,
  TruckFast,
} from "@medusajs/icons"
import React from "react"
import { LANDING_MEDIA_ASSETS } from "../lib/media-assets"
import { LandingMediaFrame } from "./LandingMediaFrame"

export function MigrationPillarsSection() {
  return (
    <section
      id="vantagens"
      className="scroll-mt-20 bg-white py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[13px] font-medium text-[#6B7280]">
            Feita para quem vende em Angola
          </p>
          <h2 className="mt-2.5 text-2xl sm:text-[36px] font-semibold tracking-[-0.02em] leading-[1.16] text-[#1A1C20] text-balance">
            Menos tempo a responder mensagens repetidas, mais encomendas concluídas
          </h2>
          <p className="mt-3.5 text-sm sm:text-base leading-[1.68] text-[#5A606D]">
            Plataformas estrangeiras ignoram o Kwanza, exigem cartões Visa internacionais e cobram em dólares. A MyShop resolve os desafios reais de quem vende em Luanda e nas restantes províncias.
          </p>
        </div>

        {/* Grade orgânica com superfícies tonais suaves e zero bordas rígidas */}
        <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Bloco 01 — Pagamentos locais */}
          <article className="lg:col-span-7 flex flex-col justify-between rounded-3xl bg-[#F6F6F4] p-7 sm:p-9">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#1F2937] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                  <CreditCard className="w-5 h-5" />
                </span>
                <span className="text-xs font-medium text-[#6B7280]">
                  Pagamentos em Kwanza
                </span>
              </div>

              <h3 className="mt-6 text-xl sm:text-[22px] font-semibold tracking-[-0.015em] text-[#1A1C20]">
                Multicaixa Express, Referência e Pagamento na Entrega
              </h3>
              <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.65] text-[#5A606D]">
                Deixe de enviar o seu IBAN por captura de ecrã no WhatsApp e de conferir comprovativos PDF tarde da noite. Ligue a sua conta e app da AppyPay para receber pagamentos online ou disponibilize Pagamento na Entrega onde tiver cobertura.
              </p>

              <div
                data-testid="appypay-pillar-callout"
                className="mt-4 rounded-2xl bg-white/90 p-4 text-xs leading-relaxed text-[#4B5563]"
              >
                <span className="font-semibold text-[#1A1C20]">
                  Requisito para pagamentos online:
                </span>{" "}
                ter uma conta comercial e app criada na{" "}
                <span className="font-semibold text-[#1A1C20]">AppyPay</span>{" "}
                para ativar Multicaixa Express e Referência na loja.
              </div>
            </div>

            <div className="mt-7">
              <LandingMediaFrame
                src={LANDING_MEDIA_ASSETS.angolaCheckout.src}
                alt={LANDING_MEDIA_ASSETS.angolaCheckout.alt}
                aspectClass="aspect-[4/3]"
                roundedClass="rounded-2xl"
              />
            </div>
          </article>

          {/* Bloco 02 — Experiência de marca */}
          <article className="lg:col-span-5 flex flex-col justify-between rounded-3xl bg-[#F6F6F4] p-7 sm:p-9">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#1F2937] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                  <Sparkles className="w-5 h-5" />
                </span>
                <span className="text-xs font-medium text-[#6B7280]">
                  Vitrine profissional
                </span>
              </div>

              <h3 className="mt-6 text-xl sm:text-[22px] font-semibold tracking-[-0.015em] text-[#1A1C20]">
                O cliente escolhe cor, tamanho e compra sozinho
              </h3>
              <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.65] text-[#5A606D]">
                Em vez de publicar dez fotos soltas nos estados e responder «ainda tem M?», mostre um catálogo claro com stock sempre atualizado e visual à altura da sua marca.
              </p>
            </div>

            <div className="mt-7">
              <LandingMediaFrame
                src={LANDING_MEDIA_ASSETS.fashionShowcase.src}
                alt={LANDING_MEDIA_ASSETS.fashionShowcase.alt}
                aspectClass="aspect-[4/3]"
                roundedClass="rounded-2xl"
              />
            </div>
          </article>

          {/* Bloco 03 — Entregas por zona */}
          <article className="lg:col-span-5 flex flex-col justify-between rounded-3xl bg-[#F6F6F4] p-7 sm:p-9">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#1F2937] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                  <TruckFast className="w-5 h-5" />
                </span>
                <span className="text-xs font-medium text-[#6B7280]">
                  Logística em Angola
                </span>
              </div>

              <h3 className="mt-6 text-xl sm:text-[22px] font-semibold tracking-[-0.015em] text-[#1A1C20]">
                Taxas claras por município e envio provincial
              </h3>
              <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.65] text-[#5A606D]">
                Defina valores de entrega adaptados à geografia real de Luanda e das províncias, sem depender de códigos postais estrangeiros.
              </p>
            </div>

            <div className="mt-7 rounded-2xl bg-white/85 p-5 space-y-3 text-xs sm:text-[13px]">
              <div className="flex items-center justify-between text-[#374151]">
                <span>Maianga · Ingombota · Centro</span>
                <span className="font-medium tabular-nums text-[#1A1C20]">
                  1.500 Kz · 24h
                </span>
              </div>
              <div className="flex items-center justify-between text-[#374151]">
                <span>Talatona · Benfica · Kilamba</span>
                <span className="font-medium tabular-nums text-[#1A1C20]">
                  2.500 Kz · 24h
                </span>
              </div>
              <div className="flex items-center justify-between text-[#374151]">
                <span>Benguela · Lubango · Huambo</span>
                <span className="font-medium tabular-nums text-[#1A1C20]">
                  4.500 Kz · 48–72h
                </span>
              </div>
            </div>
          </article>

          {/* Bloco 04 — Migração assistida */}
          <article className="lg:col-span-7 flex flex-col justify-between rounded-3xl bg-[#F6F6F4] p-7 sm:p-9">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-7 items-center">
              <div className="md:col-span-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#1F2937] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                    <RocketLaunch className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-medium text-[#6B7280]">
                    Transição tranquila
                  </span>
                </div>

                <h3 className="mt-6 text-xl sm:text-[22px] font-semibold tracking-[-0.015em] text-[#1A1C20]">
                  Comece sem parar de vender um único dia
                </h3>
                <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.65] text-[#5A606D]">
                  Organizamos os seus produtos atuais com fotos, tamanhos e preços em Kwanza. Enquanto a nova loja fica pronta em até 48h, continua a atender normalmente.
                </p>

                <ul className="mt-5 space-y-2 text-[13px] text-[#4B5563]">
                  <li>· Importação a partir de Excel, PDF ou Instagram</li>
                  <li>· Controlo automático de stock por peça</li>
                  <li>· Apoio humano em português com equipa local</li>
                </ul>
              </div>

              <div className="md:col-span-6">
                <LandingMediaFrame
                  src={LANDING_MEDIA_ASSETS.migrationLogistics.src}
                  alt={LANDING_MEDIA_ASSETS.migrationLogistics.alt}
                  aspectClass="aspect-[4/3]"
                  roundedClass="rounded-2xl"
                />
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
