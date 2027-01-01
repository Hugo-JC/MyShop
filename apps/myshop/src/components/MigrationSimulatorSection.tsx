"use client"

import {
  ChartActivity,
  CheckMini,
  Clock,
  CurrencyDollar,
} from "@medusajs/icons"
import { Button, Tabs } from "@medusajs/ui"
import React, { useMemo, useState } from "react"
import {
  ANGOLA_COMPARISON_ROWS,
  calculateMigrationImpact,
  CurrentChannelKey,
} from "../lib/migration-logic"
import { formatKwanza } from "../lib/routing"

const ORDER_VOLUME_PRESETS = [30, 80, 180, 400]
const TICKET_PRESETS = [15000, 35000, 65000, 110000]

type MigrationSimulatorSectionProps = {
  onReserveStore: () => void
}

export function MigrationSimulatorSection({
  onReserveStore,
}: MigrationSimulatorSectionProps) {
  const [monthlyOrders, setMonthlyOrders] = useState(80)
  const [averageTicketAOA, setAverageTicketAOA] = useState(35000)
  const [currentChannel, setCurrentChannel] =
    useState<CurrentChannelKey>("whatsapp")
  const [whatsappCheckoutEnabled, setWhatsappCheckoutEnabled] = useState(true)
  const [compareFocus, setCompareFocus] = useState<
    "myshop" | "whatsapp" | "marketplace"
  >("myshop")

  const impact = useMemo(
    () =>
      calculateMigrationImpact({
        monthlyOrders,
        averageTicketAOA,
        currentChannel,
        whatsappCheckoutEnabled,
      }),
    [monthlyOrders, averageTicketAOA, currentChannel, whatsappCheckoutEnabled]
  )

  return (
    <section id="simulador" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Coluna Esquerda: Simulador em Kwanza */}
          <div className="lg:col-span-6 rounded-3xl bg-[#F6F6F4] p-7 sm:p-9">
            <div className="flex items-center justify-between gap-4">
              <p className="text-[13px] font-medium text-[#6B7280]">
                Simulador de impacto
              </p>
              <span className="text-xs font-medium text-[#6B7280] tabular-nums">
                Valores em AOA
              </span>
            </div>

            <h2 className="mt-2.5 text-2xl sm:text-[30px] font-semibold tracking-[-0.02em] leading-[1.2] text-[#1A1C20] text-balance">
              Veja quantas horas e vendas ganha por mês
            </h2>

            <div className="mt-7 space-y-6">
              <div>
                <p className="text-xs font-medium text-[#4B5563] mb-2.5">
                  Onde recebe os seus pedidos hoje?
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "whatsapp" as const, label: "WhatsApp / DM" },
                    { key: "spreadsheet" as const, label: "Excel / POS" },
                    { key: "generic_store" as const, label: "Outra Loja" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setCurrentChannel(opt.key)}
                      aria-pressed={currentChannel === opt.key}
                      data-testid={`sim-channel-${opt.key}`}
                      className={`h-10 px-3 rounded-xl text-xs font-medium transition-all duration-150 whitespace-nowrap truncate ${
                        currentChannel === opt.key
                          ? "bg-[#1F2937] text-white shadow-sm"
                          : "bg-white text-[#4B5563] hover:text-[#1A1C20]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="sim-orders-range"
                    className="text-xs font-medium text-[#4B5563]"
                  >
                    Pedidos por mês
                  </label>
                  <span
                    data-testid="sim-orders-value"
                    className="text-xs font-semibold text-[#1A1C20] tabular-nums"
                  >
                    {monthlyOrders} pedidos/mês
                  </span>
                </div>
                <input
                  id="sim-orders-range"
                  type="range"
                  min={10}
                  max={600}
                  step={10}
                  value={monthlyOrders}
                  onChange={(e) => setMonthlyOrders(Number(e.target.value))}
                  data-testid="sim-orders-slider"
                  className="w-full h-2 mb-3 rounded-full bg-white accent-[#1F2937] cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-2">
                  {ORDER_VOLUME_PRESETS.map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setMonthlyOrders(qty)}
                      aria-pressed={monthlyOrders === qty}
                      data-testid={`sim-orders-${qty}`}
                      className={`h-9 rounded-xl text-xs font-medium tabular-nums transition-all duration-150 ${
                        monthlyOrders === qty
                          ? "bg-[#1F2937] text-white shadow-sm"
                          : "bg-white text-[#4B5563] hover:text-[#1A1C20]"
                      }`}
                    >
                      {qty}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="sim-ticket-range"
                    className="text-xs font-medium text-[#4B5563]"
                  >
                    Valor médio por encomenda
                  </label>
                  <span
                    data-testid="sim-ticket-value"
                    className="text-xs font-semibold text-[#1A1C20] tabular-nums"
                  >
                    {formatKwanza(averageTicketAOA)}
                  </span>
                </div>
                <input
                  id="sim-ticket-range"
                  type="range"
                  min={5000}
                  max={200000}
                  step={5000}
                  value={averageTicketAOA}
                  onChange={(e) => setAverageTicketAOA(Number(e.target.value))}
                  data-testid="sim-ticket-slider"
                  className="w-full h-2 mb-3 rounded-full bg-white accent-[#1F2937] cursor-pointer"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {TICKET_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAverageTicketAOA(val)}
                      aria-pressed={averageTicketAOA === val}
                      data-testid={`sim-ticket-${val}`}
                      className={`h-9 px-2 rounded-xl text-xs font-medium tabular-nums transition-all duration-150 whitespace-nowrap ${
                        averageTicketAOA === val
                          ? "bg-[#1F2937] text-white shadow-sm"
                          : "bg-white text-[#4B5563] hover:text-[#1A1C20]"
                      }`}
                    >
                      {formatKwanza(val)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Switch Checkout WhatsApp */}
              <div className="rounded-2xl bg-white p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#1A1C20]">
                    Checkout simplificado via WhatsApp
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#6B7280]">
                    Registo automático no Painel Admin com dados do cliente, alerta ao lojista e mensagem pronta no WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={whatsappCheckoutEnabled}
                  aria-label="Ativar checkout simplificado via WhatsApp na simulação"
                  onClick={() => setWhatsappCheckoutEnabled((prev) => !prev)}
                  data-testid="sim-whatsapp-toggle"
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]/30 ${
                    whatsappCheckoutEnabled ? "bg-[#1F2937]" : "bg-[#D1D5DB]"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      whatsappCheckoutEnabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-[0.9fr_1.35fr_1.15fr] gap-3">
              <div className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.03)] flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-[11px] text-[#6B7280] whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Tempo poupado</span>
                </div>
                <p
                  data-testid="sim-hours-saved"
                  className="mt-2.5 text-base sm:text-[17px] font-semibold text-[#1A1C20] tabular-nums whitespace-nowrap"
                >
                  {impact.hoursSavedPerMonth}h/mês
                </p>
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.03)] flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-[11px] text-[#6B7280] whitespace-nowrap">
                  <CurrencyDollar className="w-3.5 h-3.5 shrink-0" />
                  <span>Receita extra/mês</span>
                </div>
                <p
                  data-testid="sim-recovered-aoa"
                  className="mt-2.5 text-[15px] sm:text-base font-semibold text-[#1A1C20] tabular-nums whitespace-nowrap"
                >
                  +{formatKwanza(impact.recoveredRevenueAOA)}
                </p>
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.03)] flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-[11px] text-[#6B7280] whitespace-nowrap">
                  <ChartActivity className="w-3.5 h-3.5 shrink-0" />
                  <span>Checkout</span>
                </div>
                <p
                  data-testid="sim-speed-multiplier"
                  className="mt-2.5 text-[15px] sm:text-base font-semibold text-[#1A1C20] tabular-nums whitespace-nowrap"
                >
                  {impact.checkoutSpeedMultiplier}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-white/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#5A606D]">
                Potencial recuperado em 12 meses:
              </span>
              <span
                data-testid="sim-annual-recovered"
                className="font-semibold text-[#1A1C20] tabular-nums"
              >
                +{formatKwanza(impact.annualRecoveredRevenueAOA)}
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#6B7280]">
                Faturação mensal estimada:{" "}
                <span className="font-medium tabular-nums text-[#1A1C20]">
                  {formatKwanza(impact.monthlyGMV)}
                </span>
              </p>
              <Button
                type="button"
                variant="primary"
                onClick={onReserveStore}
                className="h-10 px-5 rounded-xl bg-[#1F2937] text-white hover:bg-[#111827] border-0 shadow-none text-xs font-medium whitespace-nowrap"
              >
                Quero começar agora
              </Button>
            </div>
          </div>

          {/* Coluna Direita: Comparativo transparente */}
          <div className="lg:col-span-6">
            <p className="text-[13px] font-medium text-[#6B7280]">
              Comparativo no dia a dia
            </p>
            <h3 className="mt-2.5 text-2xl sm:text-[30px] font-semibold tracking-[-0.02em] leading-[1.2] text-[#1A1C20] text-balance">
              O que muda quando o cliente compra na sua loja
            </h3>
            <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.65] text-[#5A606D]">
              Compare vender apenas por mensagens manuais ou em marketplaces com ter a sua própria loja preparada para Angola.
            </p>

            <div className="mt-7">
              <Tabs
                value={compareFocus}
                onValueChange={(v) =>
                  setCompareFocus(v as "myshop" | "whatsapp" | "marketplace")
                }
              >
                <Tabs.List className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F6F6F4] p-1.5 mb-5">
                  <Tabs.Trigger
                    value="myshop"
                    className={`h-9 px-4 rounded-xl text-xs font-medium whitespace-nowrap border-0 shadow-none transition-colors focus-visible:outline-none ${
                      compareFocus === "myshop"
                        ? "!bg-[#1F2937] !text-white data-[state=active]:!bg-[#1F2937] data-[state=active]:!text-white"
                        : "!bg-transparent !text-[#5A606D] hover:!text-[#1A1C20]"
                    }`}
                  >
                    Com MyShop
                  </Tabs.Trigger>
                  <Tabs.Trigger
                    value="whatsapp"
                    className={`h-9 px-4 rounded-xl text-xs font-medium whitespace-nowrap border-0 shadow-none transition-colors focus-visible:outline-none ${
                      compareFocus === "whatsapp"
                        ? "!bg-[#1F2937] !text-white data-[state=active]:!bg-[#1F2937] data-[state=active]:!text-white"
                        : "!bg-transparent !text-[#5A606D] hover:!text-[#1A1C20]"
                    }`}
                  >
                    WhatsApp / DM
                  </Tabs.Trigger>
                  <Tabs.Trigger
                    value="marketplace"
                    className={`h-9 px-4 rounded-xl text-xs font-medium whitespace-nowrap border-0 shadow-none transition-colors focus-visible:outline-none ${
                      compareFocus === "marketplace"
                        ? "!bg-[#1F2937] !text-white data-[state=active]:!bg-[#1F2937] data-[state=active]:!text-white"
                        : "!bg-transparent !text-[#5A606D] hover:!text-[#1A1C20]"
                    }`}
                  >
                    Marketplace
                  </Tabs.Trigger>
                </Tabs.List>
              </Tabs>

              <div className="rounded-3xl bg-[#F6F6F4] p-2 sm:p-3 space-y-2">
                {ANGOLA_COMPARISON_ROWS.map((row) => (
                  <div
                    key={row.criterion}
                    className="rounded-2xl bg-white p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start"
                  >
                    <div className="sm:col-span-4 text-xs font-semibold text-[#1A1C20]">
                      {row.criterion}
                    </div>
                    <div className="sm:col-span-8 text-xs sm:text-[13px] leading-relaxed flex items-start gap-2">
                      {compareFocus === "myshop" && (
                        <CheckMini className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      )}
                      <span
                        className={
                          compareFocus === "myshop"
                            ? "text-[#1A1C20] font-medium"
                            : "text-[#5A606D]"
                        }
                      >
                        {row[compareFocus]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
