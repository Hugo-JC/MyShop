"use client"

import { ChartActivity, CheckMini, Clock, CurrencyDollar } from "@medusajs/icons"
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
  const [compareFocus, setCompareFocus] = useState<
    "myshop" | "whatsapp" | "marketplace"
  >("myshop")

  const impact = useMemo(
    () =>
      calculateMigrationImpact({
        monthlyOrders,
        averageTicketAOA,
        currentChannel,
      }),
    [monthlyOrders, averageTicketAOA, currentChannel]
  )

  return (
    <section id="simulador" className="bg-white py-20 sm:py-28">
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
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-medium text-[#4B5563]">
                    Pedidos por mês
                  </span>
                  <span className="text-xs font-semibold text-[#1A1C20] tabular-nums">
                    {monthlyOrders} pedidos/mês
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {ORDER_VOLUME_PRESETS.map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setMonthlyOrders(qty)}
                      data-testid={`sim-orders-${qty}`}
                      className={`h-10 rounded-xl text-xs font-medium tabular-nums transition-all duration-150 ${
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
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-medium text-[#4B5563]">
                    Valor médio por encomenda
                  </span>
                  <span className="text-xs font-semibold text-[#1A1C20] tabular-nums">
                    {formatKwanza(averageTicketAOA)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {TICKET_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAverageTicketAOA(val)}
                      data-testid={`sim-ticket-${val}`}
                      className={`h-10 px-2 rounded-xl text-xs font-medium tabular-nums transition-all duration-150 whitespace-nowrap ${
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
            </div>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
                <div className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Tempo poupado</span>
                </div>
                <p
                  data-testid="sim-hours-saved"
                  className="mt-2 text-xl font-semibold text-[#1A1C20] tabular-nums"
                >
                  {impact.hoursSavedPerMonth}h/mês
                </p>
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
                <div className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                  <CurrencyDollar className="w-3.5 h-3.5" />
                  <span>Receita extra</span>
                </div>
                <p
                  data-testid="sim-recovered-aoa"
                  className="mt-2 text-lg font-semibold text-[#1A1C20] tabular-nums"
                >
                  +{formatKwanza(impact.recoveredRevenueAOA)}
                </p>
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
                <div className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                  <ChartActivity className="w-3.5 h-3.5" />
                  <span>Entrada no ar</span>
                </div>
                <p className="mt-2 text-xl font-semibold text-[#1A1C20] tabular-nums">
                  {impact.estimatedLaunchHours}h
                </p>
              </div>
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
