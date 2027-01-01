"use client"

import {
  buildWhatsAppCheckoutUrl,
  buildWhatsAppOrderMessage,
  validateWhatsAppCustomerForm,
  type WhatsAppCustomerForm,
} from "@lib/util/whatsapp-checkout"
import { HttpTypes } from "@medusajs/types"
import { useTenantSlug } from "@lib/tenant-context"
import React, { useMemo, useState } from "react"

type WhatsAppCheckoutProps = {
  cart: HttpTypes.StoreCart
  customer: HttpTypes.StoreCustomer | null
  storeName: string
  merchantWhatsAppPhone?: string | null
  countryCode?: string
}

type RegisteredOrderResponse = {
  ok?: boolean
  error?: string
  message?: string
  order?: {
    order_id: string
    display_id: number | string | null
    whatsapp_phone: string | null
    whatsapp_message: string
    whatsapp_url: string | null
  }
}

const WhatsAppModernIcon = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M16.004 3C8.832 3 3 8.83 3 16c0 2.29.6 4.52 1.737 6.484L3 29l6.716-1.714A12.94 12.94 0 0 0 16.004 29C23.176 29 29 23.17 29 16S23.176 3 16.004 3Z"
      fill="currentColor"
      fillOpacity="0.18"
    />
    <path
      d="M16.004 4.75C9.798 4.75 4.75 9.796 4.75 16c0 2.138.602 4.219 1.74 6.02l.27.428-1.028 3.924 4.022-1.027.412.244A11.21 11.21 0 0 0 16.004 27.25c6.205 0 11.25-5.046 11.25-11.25S22.21 4.75 16.004 4.75Zm6.608 15.86c-.276.777-1.608 1.484-2.215 1.576-.566.085-1.284.12-2.072-.13a18.92 18.92 0 0 1-1.883-.695c-3.314-1.43-5.477-4.765-5.643-4.986-.166-.222-1.35-1.797-1.35-3.428 0-1.63.854-2.432 1.158-2.764.304-.332.663-.415.884-.415.22 0 .442.002.635.012.204.01.477-.078.746.57.276.663.94 2.294 1.022 2.46.083.166.138.36.028.58-.11.222-.166.36-.332.554-.165.193-.348.432-.497.58-.166.166-.338.346-.145.678.193.332.858 1.415 1.842 2.292 1.266 1.128 2.333 1.477 2.664 1.643.332.166.525.138.718-.083.194-.221.829-.967 1.05-1.299.221-.331.442-.276.746-.166.304.111 1.934.912 2.266 1.078.332.166.553.249.635.387.083.139.083.802-.193 1.579Z"
      fill="currentColor"
    />
  </svg>
)

const CheckIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4.5 10.5l3.5 3.5 7.5-8" />
  </svg>
)

const CopyIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="7" y="7" width="9" height="9" rx="2" />
    <path d="M5 13H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v1" />
  </svg>
)

const WhatsAppCheckout: React.FC<WhatsAppCheckoutProps> = ({
  cart,
  customer,
  storeName,
  merchantWhatsAppPhone,
  countryCode,
}) => {
  const tenantSlug = useTenantSlug()

  const initialName = [
    cart.shipping_address?.first_name || customer?.first_name || "",
    cart.shipping_address?.last_name || customer?.last_name || "",
  ]
    .filter(Boolean)
    .join(" ")
    .trim()

  const [form, setForm] = useState<WhatsAppCustomerForm>({
    customerName: initialName,
    customerPhone:
      cart.shipping_address?.phone ||
      customer?.phone ||
      "",
    customerEmail:
      cart.email && !cart.email.endsWith(".myshop.local")
        ? cart.email
        : customer?.email || "",
    addressLine: cart.shipping_address?.address_1 || "",
    city: cart.shipping_address?.city || "",
    province: cart.shipping_address?.province || "Luanda",
    deliveryNotes: "",
  })

  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [registered, setRegistered] = useState<{
    orderId: string
    displayId: number | string | null
    message: string
    whatsappUrl: string | null
  } | null>(null)

  const validation = useMemo(() => validateWhatsAppCustomerForm(form), [form])

  const previewMessage = useMemo(() => {
    const items = (cart.items ?? []).map((item) => ({
      title: item.product_title || item.title || "Produto",
      variantTitle: item.variant_title || null,
      quantity: item.quantity,
      unitPrice: typeof item.unit_price === "number" ? item.unit_price : null,
      total: typeof item.total === "number" ? item.total : null,
    }))
    return buildWhatsAppOrderMessage({
      storeName,
      customer: {
        ...form,
        customerName: form.customerName || "[Seu nome]",
        customerPhone: form.customerPhone || "[Seu telefone]",
        addressLine: form.addressLine || "[Sua morada / referência]",
        city: form.city || "[Cidade]",
      },
      currencyCode: cart.currency_code || "aoa",
      total: typeof cart.total === "number" ? cart.total : null,
      items,
    })
  }, [cart, form, storeName])

  const effectivePreviewUrl = useMemo(
    () => buildWhatsAppCheckoutUrl(merchantWhatsAppPhone, previewMessage),
    [merchantWhatsAppPhone, previewMessage]
  )

  const updateField = <K extends keyof WhatsAppCustomerForm>(
    key: K,
    value: WhatsAppCustomerForm[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setSubmitError(null)
  }

  const handleCopyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    setSubmitError(null)

    if (!validation.valid) {
      return
    }

    setSubmitting(true)
    try {
      const response = await fetch("/api/mystore/whatsapp-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(tenantSlug ? { "x-mystore-tenant": tenantSlug } : {}),
        },
        body: JSON.stringify({
          cart_id: cart.id,
          customer_name: form.customerName.trim(),
          customer_phone: form.customerPhone.trim(),
          customer_email: form.customerEmail?.trim() || "",
          address_line: form.addressLine.trim(),
          city: form.city.trim(),
          province: form.province?.trim() || "",
          delivery_notes: form.deliveryNotes?.trim() || "",
        }),
      })

      const data = (await response.json().catch(() => ({}))) as RegisteredOrderResponse
      if (!response.ok || !data.order) {
        setSubmitError(
          data.error ||
            data.message ||
            "Não foi possível registar o seu pedido. Verifique os dados e tente novamente."
        )
        return
      }

      const fallbackUrl = buildWhatsAppCheckoutUrl(
        data.order.whatsapp_phone || merchantWhatsAppPhone,
        data.order.whatsapp_message || previewMessage
      )

      setRegistered({
        orderId: data.order.order_id,
        displayId: data.order.display_id,
        message: data.order.whatsapp_message || previewMessage,
        whatsappUrl: data.order.whatsapp_url || fallbackUrl,
      })
    } catch {
      setSubmitError(
        "Falha de ligação ao registar o pedido. Pode tentar novamente ou copiar a mensagem."
      )
    } finally {
      setSubmitting(false)
    }
  }

  const confirmedPath = registered
    ? `/${tenantSlug ? `${tenantSlug}/` : ""}${countryCode ? `${countryCode}/` : ""}order/${encodeURIComponent(registered.orderId)}/confirmed`
    : null

  if (registered) {
    const refLabel = registered.displayId
      ? `#${registered.displayId}`
      : registered.orderId.slice(-6)
    return (
      <div
        className="w-full rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8"
        data-testid="whatsapp-order-confirmed"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-neutral-900">
              Pedido {refLabel} registado com sucesso
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              A loja já recebeu o alerta do seu pedido. Clique no botão abaixo
              para enviar os detalhes diretamente no WhatsApp e combinar a
              entrega.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {registered.whatsappUrl ? (
            <a
              href={registered.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="whatsapp-open-link"
              className="inline-flex h-12 flex-1 items-center justify-center gap-2.5 rounded-xl bg-[#25D366] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1ebe5d] focus:outline-none focus:ring-2 focus:ring-[#25D366]/50"
            >
              <WhatsAppModernIcon className="h-5 w-5" />
              Enviar pedido pelo WhatsApp
            </a>
          ) : null}

          <button
            type="button"
            onClick={() => void handleCopyMessage(registered.message)}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-5 text-sm font-medium text-neutral-800 transition hover:bg-neutral-50 cursor-pointer"
          >
            {copied ? (
              <>
                <CheckIcon className="h-4 w-4 text-emerald-600" />
                Mensagem copiada
              </>
            ) : (
              <>
                <CopyIcon className="h-4 w-4" />
                Copiar mensagem
              </>
            )}
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Resumo pronto para WhatsApp
          </p>
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-neutral-800">
            {registered.message}
          </pre>
        </div>

        {confirmedPath ? (
          <div className="mt-5">
            <a
              href={confirmedPath}
              className="text-sm font-medium text-neutral-700 underline underline-offset-4 hover:text-neutral-900"
            >
              Ver resumo da encomenda
            </a>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8"
      noValidate
      data-testid="whatsapp-checkout-form"
    >
      <div className="border-b border-neutral-100 pb-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
          <WhatsAppModernIcon className="h-4 w-4" />
          Checkout simplificado via WhatsApp
        </div>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-neutral-900">
          Dados para entrega e contacto
        </h2>
        <p className="mt-1 text-sm text-neutral-600">
          Preencha os dados básicos abaixo. Vamos registar o seu pedido na loja e
          preparar a mensagem pronta para enviar pelo WhatsApp.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="wa-customer-name"
            className="mb-1.5 block text-xs font-medium text-neutral-800"
          >
            Nome completo <span className="text-rose-600">*</span>
          </label>
          <input
            id="wa-customer-name"
            type="text"
            autoComplete="name"
            value={form.customerName}
            onChange={(e) => updateField("customerName", e.target.value)}
            placeholder="Ex: Maria Fernandes"
            required
            className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
          {touched && validation.errors.customerName ? (
            <p className="mt-1 text-xs text-rose-600">
              {validation.errors.customerName}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="wa-customer-phone"
            className="mb-1.5 block text-xs font-medium text-neutral-800"
          >
            Telefone / WhatsApp <span className="text-rose-600">*</span>
          </label>
          <input
            id="wa-customer-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={form.customerPhone}
            onChange={(e) => updateField("customerPhone", e.target.value)}
            placeholder="Ex: +244 923 456 789"
            required
            className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm tabular-nums text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
          {touched && validation.errors.customerPhone ? (
            <p className="mt-1 text-xs text-rose-600">
              {validation.errors.customerPhone}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="wa-customer-email"
            className="mb-1.5 block text-xs font-medium text-neutral-800"
          >
            E-mail <span className="font-normal text-neutral-400">(opcional)</span>
          </label>
          <input
            id="wa-customer-email"
            type="email"
            autoComplete="email"
            value={form.customerEmail}
            onChange={(e) => updateField("customerEmail", e.target.value)}
            placeholder="Ex: maria@email.com"
            className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
          {touched && validation.errors.customerEmail ? (
            <p className="mt-1 text-xs text-rose-600">
              {validation.errors.customerEmail}
            </p>
          ) : null}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="wa-address-line"
            className="mb-1.5 block text-xs font-medium text-neutral-800"
          >
            Morada, bairro ou ponto de referência{" "}
            <span className="text-rose-600">*</span>
          </label>
          <input
            id="wa-address-line"
            type="text"
            autoComplete="street-address"
            value={form.addressLine}
            onChange={(e) => updateField("addressLine", e.target.value)}
            placeholder="Ex: Rua Amílcar Cabral, Bairro Maianga, junto ao Jardim"
            required
            className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
          {touched && validation.errors.addressLine ? (
            <p className="mt-1 text-xs text-rose-600">
              {validation.errors.addressLine}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="wa-city"
            className="mb-1.5 block text-xs font-medium text-neutral-800"
          >
            Cidade / Município <span className="text-rose-600">*</span>
          </label>
          <input
            id="wa-city"
            type="text"
            autoComplete="address-level2"
            value={form.city}
            onChange={(e) => updateField("city", e.target.value)}
            placeholder="Ex: Luanda / Talatona"
            required
            className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
          {touched && validation.errors.city ? (
            <p className="mt-1 text-xs text-rose-600">
              {validation.errors.city}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="wa-province"
            className="mb-1.5 block text-xs font-medium text-neutral-800"
          >
            Província <span className="font-normal text-neutral-400">(opcional)</span>
          </label>
          <input
            id="wa-province"
            type="text"
            autoComplete="address-level1"
            value={form.province}
            onChange={(e) => updateField("province", e.target.value)}
            placeholder="Ex: Luanda"
            className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="wa-delivery-notes"
            className="mb-1.5 block text-xs font-medium text-neutral-800"
          >
            Notas para entrega{" "}
            <span className="font-normal text-neutral-400">(opcional)</span>
          </label>
          <textarea
            id="wa-delivery-notes"
            rows={2}
            maxLength={500}
            value={form.deliveryNotes}
            onChange={(e) => updateField("deliveryNotes", e.target.value)}
            placeholder="Horário preferido, cor/tamanho adicional ou instruções para o estafeta."
            className="w-full resize-none rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
        </div>
      </div>

      {submitError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {submitError}
        </div>
      ) : null}

      <div className="space-y-3 pt-1">
        <button
          type="submit"
          disabled={submitting}
          data-testid="whatsapp-checkout-submit"
          className="inline-flex h-13 w-full items-center justify-center gap-2.5 rounded-xl bg-[#25D366] px-6 py-3.5 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#1ebe5d] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#25D366]/50 cursor-pointer"
        >
          <WhatsAppModernIcon className="h-5 w-5" />
          {submitting
            ? "A registar pedido..."
            : "Comprar pelo WhatsApp"}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
          <span>
            Pagamento e entrega combinados diretamente com a loja.
          </span>
          {effectivePreviewUrl && validation.valid ? (
            <a
              href={effectivePreviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
            >
              Abrir WhatsApp direto
            </a>
          ) : null}
        </div>
      </div>

      <details className="rounded-xl border border-neutral-200 bg-neutral-50/80 p-3.5">
        <summary className="flex cursor-pointer items-center justify-between text-xs font-medium text-neutral-700">
          <span>Pré-visualizar mensagem do WhatsApp</span>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              void handleCopyMessage(previewMessage)
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-neutral-600 hover:bg-white hover:text-neutral-900 cursor-pointer"
          >
            {copied ? (
              <>
                <CheckIcon className="h-3.5 w-3.5 text-emerald-600" />
                Copiado
              </>
            ) : (
              <>
                <CopyIcon className="h-3.5 w-3.5" />
                Copiar
              </>
            )}
          </button>
        </summary>
        <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-relaxed text-neutral-700">
          {previewMessage}
        </pre>
      </details>
    </form>
  )
}

export default WhatsAppCheckout
