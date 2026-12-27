import { createHmac, timingSafeEqual } from "node:crypto"
import { MedusaError } from "@medusajs/framework/utils"

export type AppyPayMethodKind = "GPO" | "REF"

export type NormalizedAngolaPhone = {
  local9: string
  e164: string
  compact: string
  masked: string
}

export type AppyPayChargeResponse = {
  id: string
  status: string
  amount: number
  currency: string
  merchantTransactionId: string
  method: AppyPayMethodKind
  mode: "live" | "sandbox"
  reference?: {
    entity: string
    referenceNumber: string
    expiresAt: string
  }
  phoneMasked?: string
  raw?: Record<string, unknown>
}

export type AppyPayClientOptions = {
  authUrl: string
  baseUrl: string
  clientId?: string
  clientSecret?: string
  resource?: string
  gpoPaymentMethod?: string
  refPaymentMethod?: string
  entity?: string
  allowSimulation?: boolean
}

const ANGOLA_LOCAL_PHONE_PATTERN = /^9\d{8}$/

/**
 * Normalizes Angola mobile phone numbers into 9-digit local format (`923456789`)
 * and international E.164 format (`+244923456789`).
 */
export function normalizeAngolaPhone(raw: string): NormalizedAngolaPhone {
  const digitsOnly = raw.replace(/\D/g, "")
  let local9 = digitsOnly

  if (digitsOnly.startsWith("00244")) {
    local9 = digitsOnly.slice(5)
  } else if (digitsOnly.startsWith("244") && digitsOnly.length === 12) {
    local9 = digitsOnly.slice(3)
  }

  if (!ANGOLA_LOCAL_PHONE_PATTERN.test(local9)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Numero Multicaixa Express invalido. Informe 9 digitos angolanos comecados por 9 (ex: 923 456 789)."
    )
  }

  return {
    local9,
    e164: `+244${local9}`,
    compact: `244${local9}`,
    masked: `${local9.slice(0, 3)} *** ${local9.slice(6)}`,
  }
}

export function buildAppyPayMerchantTransactionId(sessionId: string): string {
  const sanitized = sessionId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10)
  return `MS${sanitized || Date.now().toString(36)}`.slice(0, 15)
}

export function formatAppyPayAmount(amount: number, currencyCode: string): number {
  const normalizedCurrency = currencyCode.trim().toLowerCase()
  const numeric = Number(amount)
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "O valor do pagamento AppyPay deve ser superior a zero."
    )
  }

  if (normalizedCurrency === "aoa") {
    return Math.round(numeric)
  }
  return Number(numeric.toFixed(2))
}

export function buildAppyPayGpoPayload(input: {
  amount: number
  currencyCode: string
  sessionId: string
  phoneNumber: string
  paymentMethodId?: string
  description?: string
}): Record<string, unknown> {
  const normalizedPhone = normalizeAngolaPhone(input.phoneNumber)
  return {
    amount: formatAppyPayAmount(input.amount, input.currencyCode),
    currency: input.currencyCode.trim().toUpperCase(),
    description: input.description || "Pagamento MyShop Multicaixa Express",
    merchantTransactionId: buildAppyPayMerchantTransactionId(input.sessionId),
    paymentMethod: input.paymentMethodId || "GPO_APPYPAY",
    paymentInfo: {
      phoneNumber: normalizedPhone.local9,
    },
  }
}

export function buildAppyPayReferencePayload(input: {
  amount: number
  currencyCode: string
  sessionId: string
  paymentMethodId?: string
  description?: string
  expiresInHours?: number
}): Record<string, unknown> {
  const expiresHours = Math.max(1, Math.min(168, input.expiresInHours ?? 48))
  const expiresAt = new Date(
    Date.now() + expiresHours * 60 * 60 * 1000
  ).toISOString()

  return {
    amount: formatAppyPayAmount(input.amount, input.currencyCode),
    currency: input.currencyCode.trim().toUpperCase(),
    description: input.description || "Pagamento por Referencia MyShop",
    merchantTransactionId: buildAppyPayMerchantTransactionId(input.sessionId),
    paymentMethod: input.paymentMethodId || "REF_APPYPAY",
    options: {
      expirationDate: expiresAt,
    },
  }
}

export function generateDeterministicAppyPayReference(sessionId: string): string {
  const digest = createHmac("sha256", "myshop-ref")
    .update(sessionId)
    .digest("hex")
  const numeric = BigInt("0x" + digest.slice(0, 10)).toString()
  return numeric.slice(0, 9).padStart(9, "1")
}

export type MappedMedusaPaymentStatus =
  | "authorized"
  | "captured"
  | "pending"
  | "requires_more"
  | "canceled"
  | "error"

export function mapAppyPayStatusToMedusa(
  rawStatus?: string | null
): MappedMedusaPaymentStatus {
  const normalized = (rawStatus || "").trim().toLowerCase()
  switch (normalized) {
    case "captured":
    case "paid":
    case "success":
    case "succeeded":
    case "completed":
      return "captured"
    case "authorized":
    case "approved":
      return "authorized"
    case "pending":
    case "processing":
    case "created":
    case "awaiting_payment":
      return "pending"
    case "requires_more":
    case "challenge":
      return "requires_more"
    case "canceled":
    case "cancelled":
    case "expired":
      return "canceled"
    case "failed":
    case "error":
    case "rejected":
    case "declined":
      return "error"
    default:
      return "pending"
  }
}

export function verifyAppyPayWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined,
  secret: string | undefined
): boolean {
  if (!secret || !signatureHeader) {
    return false
  }

  const cleanedHeader = signatureHeader
    .trim()
    .replace(/^sha256=/i, "")
    .toLowerCase()

  if (!/^[a-f0-9]{64}$/.test(cleanedHeader)) {
    return false
  }

  const expectedHex = createHmac("sha256", secret)
    .update(typeof rawBody === "string" ? rawBody : rawBody.toString("utf8"))
    .digest("hex")

  const actualBuf = Buffer.from(cleanedHeader, "hex")
  const expectedBuf = Buffer.from(expectedHex, "hex")

  if (actualBuf.length !== expectedBuf.length) {
    return false
  }

  return timingSafeEqual(actualBuf, expectedBuf)
}

type CachedToken = {
  accessToken: string
  expiresAtMs: number
}

const tokenCache = new Map<string, CachedToken>()

export class AppyPayClient {
  private readonly options: AppyPayClientOptions

  constructor(options: AppyPayClientOptions) {
    this.options = options
  }

  isConfigured(): boolean {
    return Boolean(
      this.options.clientId &&
        this.options.clientSecret &&
        this.options.resource
    )
  }

  async getAccessToken(): Promise<string> {
    if (
      !this.options.clientId ||
      !this.options.clientSecret ||
      !this.options.resource
    ) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Credenciais AppyPay incompletas (APPYPAY_CLIENT_ID, APPYPAY_CLIENT_SECRET, APPYPAY_RESOURCE)."
      )
    }

    const cacheKey = `${this.options.authUrl}:${this.options.clientId}:${this.options.resource}`
    const cached = tokenCache.get(cacheKey)
    if (cached && cached.expiresAtMs > Date.now() + 60_000) {
      return cached.accessToken
    }

    const form = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: this.options.clientId,
      client_secret: this.options.clientSecret,
      resource: this.options.resource,
    })

    const response = await fetch(this.options.authUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(15_000),
    })

    if (!response.ok) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Falha na autenticacao OAuth2 AppyPay (HTTP ${response.status}).`
      )
    }

    const payload = (await response.json()) as {
      access_token?: string
      expires_in?: number
    }

    if (!payload.access_token) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "AppyPay nao devolveu access_token valido."
      )
    }

    const ttlMs = Math.max(120, Number(payload.expires_in ?? 3600)) * 1000
    tokenCache.set(cacheKey, {
      accessToken: payload.access_token,
      expiresAtMs: Date.now() + ttlMs,
    })

    return payload.access_token
  }

  async testAuthConnectivity(): Promise<{
    ok: boolean
    mode: "live" | "unconfigured"
    message: string
  }> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        mode: "unconfigured",
        message:
          "Credenciais AppyPay em falta. Preencha APPYPAY_CLIENT_ID, APPYPAY_CLIENT_SECRET e APPYPAY_RESOURCE.",
      }
    }

    await this.getAccessToken()
    return {
      ok: true,
      mode: "live",
      message: "Token OAuth2 AppyPay obtido com sucesso.",
    }
  }

  async createCharge(input: {
    method: AppyPayMethodKind
    amount: number
    currencyCode: string
    sessionId: string
    phoneNumber?: string
    description?: string
  }): Promise<AppyPayChargeResponse> {
    const merchantTransactionId = buildAppyPayMerchantTransactionId(
      input.sessionId
    )
    const normalizedCurrency = input.currencyCode.trim().toUpperCase()
    const amount = formatAppyPayAmount(input.amount, input.currencyCode)
    const entity = this.options.entity || "00191"

    let phoneMasked: string | undefined
    if (input.method === "GPO" && input.phoneNumber) {
      phoneMasked = normalizeAngolaPhone(input.phoneNumber).masked
    }

    if (!this.isConfigured()) {
      if (this.options.allowSimulation === false) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "AppyPay nao configurado neste ambiente. Configure as credenciais para processar pagamentos reais."
        )
      }

      const simId = `appypay_sim_${input.method.toLowerCase()}_${merchantTransactionId}`
      const expiresAt = new Date(
        Date.now() + 48 * 60 * 60 * 1000
      ).toISOString()

      return {
        id: simId,
        status: "Pending",
        amount,
        currency: normalizedCurrency,
        merchantTransactionId,
        method: input.method,
        mode: "sandbox",
        phoneMasked,
        reference:
          input.method === "REF"
            ? {
                entity,
                referenceNumber: generateDeterministicAppyPayReference(
                  input.sessionId
                ),
                expiresAt,
              }
            : undefined,
      }
    }

    const token = await this.getAccessToken()
    const body =
      input.method === "GPO"
        ? buildAppyPayGpoPayload({
            amount,
            currencyCode: normalizedCurrency,
            sessionId: input.sessionId,
            phoneNumber: input.phoneNumber || "",
            paymentMethodId: this.options.gpoPaymentMethod,
            description: input.description,
          })
        : buildAppyPayReferencePayload({
            amount,
            currencyCode: normalizedCurrency,
            sessionId: input.sessionId,
            paymentMethodId: this.options.refPaymentMethod,
            description: input.description,
          })

    const base = this.options.baseUrl.replace(/\/+$/, "")
    const response = await fetch(`${base}/charges`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "")
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `AppyPay recusou a cobranca (HTTP ${response.status}): ${errorText.slice(0, 180)}`
      )
    }

    const json = (await response.json()) as Record<string, unknown>
    const responseStatus = String(
      (json.responseStatus as { status?: string } | undefined)?.status ||
        json.status ||
        "Pending"
    )
    const refData = (json.responseStatus as {
      reference?: {
        entity?: string
        referenceNumber?: string
        dueDate?: string
      }
    } | undefined)?.reference

    if (input.method === "REF" && !refData?.referenceNumber) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "AppyPay nao devolveu referenceNumber valido para o Pagamento por Referencia."
      )
    }

    return {
      id: String(json.id || merchantTransactionId),
      status: responseStatus,
      amount,
      currency: normalizedCurrency,
      merchantTransactionId,
      method: input.method,
      mode: "live",
      phoneMasked,
      reference:
        input.method === "REF" && refData?.referenceNumber
          ? {
              entity: refData.entity || entity,
              referenceNumber: refData.referenceNumber,
              expiresAt:
                refData.dueDate ||
                new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
            }
          : undefined,
      raw: json,
    }
  }

  async getCharge(chargeId: string): Promise<{ status: string }> {
    if (!this.isConfigured() || chargeId.startsWith("appypay_sim_")) {
      return { status: "Authorized" }
    }

    const token = await this.getAccessToken()
    const base = this.options.baseUrl.replace(/\/+$/, "")
    const response = await fetch(`${base}/charges/${encodeURIComponent(chargeId)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15_000),
    })

    if (!response.ok) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Falha ao consultar cobranca AppyPay ${chargeId} (HTTP ${response.status}).`
      )
    }

    const json = (await response.json()) as Record<string, unknown>
    const status = String(
      (json.responseStatus as { status?: string } | undefined)?.status ||
        json.status ||
        "Pending"
    )
    return { status }
  }
}
