"use client"

import {
  ArrowRight,
  BuildingStorefront,
  CheckCircleSolid,
  Phone,
  ShieldCheck,
} from "@medusajs/icons"
import { Button, Input, Label, Select } from "@medusajs/ui"
import React, { useState } from "react"
import {
  ANGOLA_PROVINCE_OPTIONS,
  MYSHOP_PLANS,
  MyShopPlanId,
} from "../lib/migration-logic"
import { formatKwanza, validateOnboardingForm } from "../lib/routing"

type MigrationSubmission = {
  storeName: string
  whatsapp: string
  email: string
  province: string
  currentChannel: string
  planName: string
  submittedAt: string
}

type MigrationLeadSectionProps = {
  selectedPlanId?: MyShopPlanId
  onPlanChange?: (planId: MyShopPlanId) => void
}

export function MigrationLeadSection({
  selectedPlanId = "crescimento",
  onPlanChange,
}: MigrationLeadSectionProps) {
  const [storeName, setStoreName] = useState("")
  const [whatsapp, setWhatsapp] = useState("")
  const [email, setEmail] = useState("")
  const [province, setProvince] = useState("Luanda")
  const [currentChannel, setCurrentChannel] = useState("Instagram & WhatsApp")
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState<MigrationSubmission | null>(null)

  const selectedPlan =
    MYSHOP_PLANS.find((plan) => plan.id === selectedPlanId) ?? MYSHOP_PLANS[1]

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const check = validateOnboardingForm({
      storeName,
      whatsapp,
      email,
    })

    if (!check.valid) {
      setErrorMsg(check.error ?? "Verifique os dados informados.")
      return
    }

    setErrorMsg(null)
    setSubmitted({
      storeName: storeName.trim(),
      whatsapp: whatsapp.trim(),
      email: email.trim(),
      province,
      currentChannel,
      planName: selectedPlan.name,
      submittedAt: new Date().toLocaleTimeString("pt-AO", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    })
  }

  const resetForm = () => {
    setSubmitted(null)
    setStoreName("")
    setWhatsapp("")
    setEmail("")
    setErrorMsg(null)
  }

  return (
    <section id="comecar" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Explicação direta */}
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[13px] font-medium text-[#6B7280]">
              Comece sem complicação
            </p>
            <h2 className="text-2xl sm:text-[34px] font-semibold tracking-[-0.02em] leading-[1.18] text-[#1A1C20] text-balance">
              Pronto para dar uma casa própria à sua loja?
            </h2>
            <p className="text-sm sm:text-[15px] leading-[1.68] text-[#5A606D]">
              Deixe os seus contactos para prepararmos a sua loja e ajudarmos a trazer os primeiros produtos em até 48 horas, sem compromisso inicial.
            </p>

            <div className="pt-3 space-y-4 text-xs sm:text-sm text-[#4B5563]">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F6F6F4] text-[#1F2937]">
                  <BuildingStorefront className="w-4 h-4" />
                </span>
                <span className="pt-1">
                  Organização do catálogo inicial com fotos, tamanhos e preços em Kwanza
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F6F6F4] text-[#1F2937]">
                  <Phone className="w-4 h-4" />
                </span>
                <span className="pt-1">
                  Apoio para configurar o checkout via WhatsApp e alertas imediatos de novos pedidos
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F6F6F4] text-[#1F2937]">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span className="pt-1">
                  Zero custos escondidos ou necessidade de cartão internacional
                </span>
              </div>
            </div>
          </div>

          {/* Formulário orgânico Medusa UI sobre cartão stone suave */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-[#F6F6F4] p-7 sm:p-9">
              {submitted ? (
                <div
                  data-testid="migration-success-state"
                  className="space-y-5"
                >
                  <div className="flex items-center gap-3.5">
                    <CheckCircleSolid className="w-6 h-6 text-emerald-600 shrink-0" />
                    <div>
                      <h3 className="text-lg font-semibold text-[#1A1C20]">
                        Pedido registado para {submitted.storeName}
                      </h3>
                      <p className="text-xs text-[#6B7280] mt-0.5">
                        Plano {submitted.planName} · {submitted.province} ·{" "}
                        {submitted.currentChannel} · {submitted.submittedAt}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white p-5 space-y-2 text-xs sm:text-sm text-[#4B5563]">
                    <p>
                      A nossa equipa vai entrar em contacto pelo WhatsApp{" "}
                      <span className="font-semibold text-[#1A1C20]">
                        {submitted.whatsapp}
                      </span>{" "}
                      e pelo email{" "}
                      <span className="font-semibold text-[#1A1C20]">
                        {submitted.email}
                      </span>{" "}
                      para recolher as fotos, os preços iniciais e configurar os alertas do WhatsApp da sua loja.
                    </p>
                  </div>

                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={resetForm}
                      className="h-10 rounded-xl bg-white text-[#1A1C20] hover:bg-[#FAF9F7] border-0 shadow-none text-xs font-medium px-4"
                    >
                      Enviar outro pedido
                    </Button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="space-y-5"
                  data-testid="migration-lead-form"
                >
                  {/* Seletor interativo do plano desejado */}
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-[#374151]">
                      Plano de interesse
                    </span>
                    <div
                      role="group"
                      aria-label="Escolher plano de interesse"
                      className="grid grid-cols-3 gap-2"
                    >
                      {MYSHOP_PLANS.map((plan) => {
                        const active = plan.id === selectedPlanId
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            onClick={() => onPlanChange?.(plan.id)}
                            aria-pressed={active}
                            data-testid={`lead-plan-${plan.id}`}
                            className={`h-11 px-3 rounded-xl text-left transition-all duration-150 flex flex-col justify-center ${
                              active
                                ? "bg-[#1F2937] text-white shadow-sm"
                                : "bg-white text-[#4B5563] hover:text-[#1A1C20]"
                            }`}
                          >
                            <span className="text-xs font-semibold leading-tight truncate">
                              {plan.name}
                            </span>
                            {plan.monthlyPriceAOA !== null && (
                              <span
                                className={`text-[10px] tabular-nums ${
                                  active ? "text-[#D1D5DB]" : "text-[#6B7280]"
                                }`}
                              >
                                {formatKwanza(plan.monthlyPriceAOA)}/mês
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="ms-store-name"
                      className="text-xs font-medium text-[#374151]"
                    >
                      Nome da loja ou marca
                    </Label>
                    <Input
                      id="ms-store-name"
                      name="storeName"
                      placeholder="Ex: Kizomba Atelier"
                      value={storeName}
                      onChange={(e) => {
                        setStoreName(e.target.value)
                        if (errorMsg) setErrorMsg(null)
                      }}
                      className="rounded-xl bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="ms-whatsapp"
                        className="text-xs font-medium text-[#374151]"
                      >
                        WhatsApp (Angola)
                      </Label>
                      <Input
                        id="ms-whatsapp"
                        name="whatsapp"
                        type="tel"
                        placeholder="+244 923 456 789"
                        value={whatsapp}
                        onChange={(e) => {
                          setWhatsapp(e.target.value)
                          if (errorMsg) setErrorMsg(null)
                        }}
                        className="rounded-xl bg-white"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="ms-email"
                        className="text-xs font-medium text-[#374151]"
                      >
                        Email de contacto
                      </Label>
                      <Input
                        id="ms-email"
                        name="email"
                        type="email"
                        placeholder="loja@suamarca.ao"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          if (errorMsg) setErrorMsg(null)
                        }}
                        className="rounded-xl bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="ms-province"
                        className="text-xs font-medium text-[#374151]"
                      >
                        Província principal
                      </Label>
                      <Select value={province} onValueChange={setProvince}>
                        <Select.Trigger
                          id="ms-province"
                          className="w-full bg-white"
                        >
                          <Select.Value placeholder="Selecione a província" />
                        </Select.Trigger>
                        <Select.Content>
                          {ANGOLA_PROVINCE_OPTIONS.map((prov) => (
                            <Select.Item key={prov} value={prov}>
                              {prov}
                            </Select.Item>
                          ))}
                        </Select.Content>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="ms-channel"
                        className="text-xs font-medium text-[#374151]"
                      >
                        Onde vende atualmente
                      </Label>
                      <Select
                        value={currentChannel}
                        onValueChange={setCurrentChannel}
                      >
                        <Select.Trigger
                          id="ms-channel"
                          className="w-full bg-white"
                        >
                          <Select.Value placeholder="Canal atual" />
                        </Select.Trigger>
                        <Select.Content>
                          <Select.Item value="Instagram & WhatsApp">
                            Instagram & WhatsApp
                          </Select.Item>
                          <Select.Item value="Outra plataforma">
                            Outra plataforma online
                          </Select.Item>
                          <Select.Item value="Folha Excel / Loja Física">
                            Folha Excel / Loja Física
                          </Select.Item>
                          <Select.Item value="Nova loja do zero">
                            Nova marca a começar
                          </Select.Item>
                        </Select.Content>
                      </Select>
                    </div>
                  </div>

                  {errorMsg && (
                    <p
                      role="alert"
                      data-testid="migration-form-error"
                      className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
                    >
                      {errorMsg}
                    </p>
                  )}

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-xs text-[#6B7280]">
                      Resposta em menos de 24h úteis · Sem compromisso
                    </p>
                    <Button
                      type="submit"
                      variant="primary"
                      size="large"
                      data-testid="migration-submit-button"
                      className="h-11 px-6 rounded-xl bg-[#1F2937] text-white hover:bg-[#111827] border-0 shadow-none text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <span>Criar a minha loja</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
