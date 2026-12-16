"use client"

import { ArrowRight, CheckMini, CreditCard } from "@medusajs/icons"
import { Button } from "@medusajs/ui"
import React, { useState } from "react"
import { MYSHOP_PLANS, MyShopPlanId } from "../lib/migration-logic"
import { formatKwanza } from "../lib/routing"

type PricingPlansSectionProps = {
  selectedPlanId?: MyShopPlanId
  onSelectPlan: (planId: MyShopPlanId) => void
}

export function PricingPlansSection({
  selectedPlanId,
  onSelectPlan,
}: PricingPlansSectionProps) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly"
  )

  return (
    <section id="planos" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-[13px] font-medium text-[#6B7280]">
              Planos transparentes em Kwanzas
            </p>
            <h2 className="mt-2.5 text-2xl sm:text-[36px] font-semibold tracking-[-0.02em] leading-[1.16] text-[#1A1C20] text-balance">
              Escolha o ritmo certo para o momento da sua marca
            </h2>
            <p className="mt-3.5 text-sm sm:text-base leading-[1.68] text-[#5A606D]">
              Sem surpresas em dólares nem comissões escondidas por cada venda. Os valores e privilégios base podem ser ajustados consoante o crescimento da sua operação.
            </p>
          </div>

          <div
            role="group"
            aria-label="Ciclo de faturação"
            className="inline-flex self-start lg:self-auto items-center gap-1.5 rounded-2xl bg-[#F6F6F4] p-1.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              aria-pressed={billingCycle === "monthly"}
              data-testid="plans-billing-monthly"
              className={`h-9 px-4 rounded-xl text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                billingCycle === "monthly"
                  ? "bg-[#1F2937] text-white shadow-sm"
                  : "bg-transparent text-[#5A606D] hover:text-[#1A1C20]"
              }`}
            >
              Mensal
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              aria-pressed={billingCycle === "annual"}
              data-testid="plans-billing-annual"
              className={`h-9 px-4 rounded-xl text-xs font-medium transition-all duration-150 whitespace-nowrap inline-flex items-center gap-1.5 ${
                billingCycle === "annual"
                  ? "bg-[#1F2937] text-white shadow-sm"
                  : "bg-transparent text-[#5A606D] hover:text-[#1A1C20]"
              }`}
            >
              <span>Anual</span>
              <span
                className={
                  billingCycle === "annual"
                    ? "text-[#93C5FD] font-semibold"
                    : "text-[#2563EB] font-semibold"
                }
              >
                -20%
              </span>
            </button>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-7 items-stretch">
          {MYSHOP_PLANS.map((plan) => {
            const isHighlighted = Boolean(plan.highlighted)
            const isSelected = selectedPlanId === plan.id
            const displayPrice =
              billingCycle === "annual"
                ? plan.annualMonthlyPriceAOA
                : plan.monthlyPriceAOA

            return (
              <article
                key={plan.id}
                data-testid={`plan-card-${plan.id}`}
                className={`rounded-3xl p-7 sm:p-9 flex flex-col justify-between transition-all duration-200 ${
                  isHighlighted
                    ? "bg-[#1A1C20] text-white shadow-[0_14px_40px_-14px_rgba(24,24,27,0.24)]"
                    : "bg-[#F6F6F4] text-[#1A1C20]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h3
                      className={`text-lg font-semibold tracking-[-0.015em] ${
                        isHighlighted ? "text-white" : "text-[#1A1C20]"
                      }`}
                    >
                      {plan.name}
                    </h3>
                    {plan.badge && (
                      <span className="text-xs font-medium text-[#93C5FD]">
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-2 text-sm leading-[1.6] ${
                      isHighlighted ? "text-[#D1D5DB]" : "text-[#5A606D]"
                    }`}
                  >
                    {plan.tagline}
                  </p>

                  <div className="mt-6">
                    {displayPrice !== null ? (
                      <div className="flex items-baseline gap-1.5">
                        <span
                          data-testid={`plan-price-${plan.id}`}
                          className={`text-3xl font-semibold tracking-[-0.02em] tabular-nums ${
                            isHighlighted ? "text-white" : "text-[#1A1C20]"
                          }`}
                        >
                          {formatKwanza(displayPrice)}
                        </span>
                        <span
                          className={`text-xs ${
                            isHighlighted ? "text-[#9CA3AF]" : "text-[#6B7280]"
                          }`}
                        >
                          /mês
                        </span>
                      </div>
                    ) : (
                      <span className="text-2xl font-semibold tracking-[-0.02em]">
                        Sob consulta
                      </span>
                    )}
                    <p
                      className={`mt-1 text-xs ${
                        isHighlighted ? "text-[#9CA3AF]" : "text-[#6B7280]"
                      }`}
                    >
                      {billingCycle === "annual"
                        ? "Equivalente mensal com faturação anual (-20%)"
                        : "Valor base de referência em Kwanza"}
                    </p>
                  </div>

                  <ul className="mt-7 space-y-3">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed"
                      >
                        <CheckMini
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isHighlighted
                              ? "text-[#34D399]"
                              : "text-emerald-600"
                          }`}
                        />
                        <span
                          className={
                            isHighlighted ? "text-[#E5E7EB]" : "text-[#374151]"
                          }
                        >
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-2">
                  <Button
                    type="button"
                    variant={isHighlighted ? "secondary" : "primary"}
                    onClick={() => onSelectPlan(plan.id)}
                    data-testid={`plan-select-${plan.id}`}
                    className={`w-full h-11 rounded-xl border-0 shadow-none text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                      isHighlighted
                        ? "bg-white text-[#1A1C20] hover:bg-[#FAF9F7]"
                        : "bg-[#1F2937] text-white hover:bg-[#111827]"
                    }`}
                  >
                    <span>
                      {isSelected ? `${plan.name} selecionado` : plan.ctaLabel}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  <p
                    className={`mt-3 text-center text-[11px] ${
                      isHighlighted ? "text-[#9CA3AF]" : "text-[#6B7280]"
                    }`}
                  >
                    {plan.footnote}
                  </p>
                </div>
              </article>
            )
          })}
        </div>

        {/* Nota clara sobre AppyPay e planos ajustáveis */}
        <div className="mt-8 rounded-2xl bg-[#FAF9F7] p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-[#1F2937] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <CreditCard className="w-5 h-5" />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#1A1C20]">
                Sobre pagamentos online em todos os planos
              </p>
              <p className="mt-0.5 text-xs sm:text-[13px] leading-relaxed text-[#5A606D]">
                Para aceitar Multicaixa Express e Referência diretamente no checkout, precisa de ter uma conta e app comercial ativa na AppyPay ligada à loja. O Pagamento na Entrega funciona em todos os planos sem app externa.
              </p>
            </div>
          </div>

          <a
            href="#faq"
            className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
          >
            Ver detalhes no FAQ →
          </a>
        </div>
      </div>
    </section>
  )
}
