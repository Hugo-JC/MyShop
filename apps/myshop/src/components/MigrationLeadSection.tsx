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
import { ANGOLA_PROVINCE_OPTIONS } from "../lib/migration-logic"
import { validateOnboardingForm } from "../lib/routing"

type MigrationSubmission = {
  storeName: string
  whatsapp: string
  email: string
  province: string
  currentChannel: string
  submittedAt: string
}

export function MigrationLeadSection() {
  const [storeName, setStoreName] = useState("")
  const [whatsapp, setWhatsapp] = useState("")
  const [email, setEmail] = useState("")
  const [province, setProvince] = useState("Luanda")
  const [currentChannel, setCurrentChannel] = useState("Instagram & WhatsApp")
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState<MigrationSubmission | null>(null)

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
    <section id="comecar" className="bg-[#FAF9F7] py-20 sm:py-28">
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
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#1F2937] shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
                  <BuildingStorefront className="w-4 h-4" />
                </span>
                <span className="pt-1">
                  Organização do catálogo inicial com fotos, tamanhos e preços em Kwanza
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#1F2937] shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
                  <Phone className="w-4 h-4" />
                </span>
                <span className="pt-1">
                  Acompanhamento próximo via WhatsApp com a nossa equipa em Luanda
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#1F2937] shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span className="pt-1">
                  Zero custos escondidos ou necessidade de cartão internacional
                </span>
              </div>
            </div>
          </div>

          {/* Formulário orgânico Medusa UI */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white p-7 sm:p-9 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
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
                        {submitted.province} · {submitted.currentChannel} · {submitted.submittedAt}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#F6F6F4] p-5 space-y-2 text-xs sm:text-sm text-[#4B5563]">
                    <p>
                      A nossa equipa vai entrar em contacto pelo WhatsApp{" "}
                      <span className="font-semibold text-[#1A1C20]">
                        {submitted.whatsapp}
                      </span>{" "}
                      e pelo email{" "}
                      <span className="font-semibold text-[#1A1C20]">
                        {submitted.email}
                      </span>{" "}
                      para recolher as fotos e os preços iniciais da sua loja.
                    </p>
                  </div>

                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={resetForm}
                      className="h-10 rounded-xl bg-[#F6F6F4] text-[#1A1C20] hover:bg-[#EAEAE6] border-0 shadow-none text-xs font-medium px-4"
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
                      className="rounded-xl bg-[#FAF9F7]"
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
                        className="rounded-xl bg-[#FAF9F7]"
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
                        className="rounded-xl bg-[#FAF9F7]"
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
                        <Select.Trigger id="ms-province" className="w-full">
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
                        <Select.Trigger id="ms-channel" className="w-full">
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
