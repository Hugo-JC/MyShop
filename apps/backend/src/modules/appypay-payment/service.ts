import {
  AbstractPaymentProvider,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  Logger,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import {
  AppyPayClient,
  type AppyPayMethodKind,
  mapAppyPayStatusToMedusa,
  normalizeAngolaPhone,
} from "../../lib/appypay"
import { getBackendEnv } from "../../lib/env"

export type AppyPayModuleOptions = {
  method?: AppyPayMethodKind
  authUrl?: string
  baseUrl?: string
  clientId?: string
  clientSecret?: string
  resource?: string
  gpoPaymentMethod?: string
  refPaymentMethod?: string
  entity?: string
}

type InjectedDependencies = {
  logger?: Logger
}

function toMedusaStatus(status: string): PaymentSessionStatus {
  switch (mapAppyPayStatusToMedusa(status)) {
    case "captured":
      return PaymentSessionStatus.CAPTURED
    case "authorized":
      return PaymentSessionStatus.AUTHORIZED
    case "requires_more":
      return PaymentSessionStatus.REQUIRES_MORE
    case "canceled":
      return PaymentSessionStatus.CANCELED
    case "error":
      return PaymentSessionStatus.ERROR
    default:
      return PaymentSessionStatus.PENDING
  }
}

export class AppyPayPaymentProviderBase extends AbstractPaymentProvider<AppyPayModuleOptions> {
  static identifier = "appypay"

  protected readonly methodKind: AppyPayMethodKind
  protected readonly client: AppyPayClient
  protected readonly logger_?: Logger

  constructor(
    container: InjectedDependencies,
    options: AppyPayModuleOptions = {},
    defaultMethod: AppyPayMethodKind = "GPO"
  ) {
    super(container, options)
    this.logger_ = container.logger
    const env = getBackendEnv()
    this.methodKind = options.method || defaultMethod
    this.client = new AppyPayClient({
      authUrl: options.authUrl || env.APPYPAY_AUTH_URL,
      baseUrl: options.baseUrl || env.APPYPAY_BASE_URL,
      clientId: options.clientId || env.APPYPAY_CLIENT_ID,
      clientSecret: options.clientSecret || env.APPYPAY_CLIENT_SECRET,
      resource: options.resource || env.APPYPAY_RESOURCE,
      gpoPaymentMethod: options.gpoPaymentMethod || env.APPYPAY_GPO_PAYMENT_METHOD,
      refPaymentMethod: options.refPaymentMethod || env.APPYPAY_REF_PAYMENT_METHOD,
      entity: options.entity || env.APPYPAY_ENTITY,
      allowSimulation: env.NODE_ENV !== "production",
    })
  }

  async initiatePayment(
    input: InitiatePaymentInput
  ): Promise<InitiatePaymentOutput> {
    const rawData = (input.data ?? {}) as Record<string, unknown>
    const sessionId = String(
      input.context?.idempotency_key ||
        rawData.session_id ||
        `sess_${Date.now()}`
    )
    const rawPhone =
      typeof rawData.phone_number === "string"
        ? rawData.phone_number
        : typeof input.context?.customer?.phone === "string"
          ? input.context.customer.phone
          : undefined

    if (this.methodKind === "GPO" && rawPhone && rawPhone.trim().length > 0) {
      // Validate format when shopper supplied a phone number early
      normalizeAngolaPhone(rawPhone)
    }

    const charge = await this.client.createCharge({
      method: this.methodKind,
      amount: Number(input.amount),
      currencyCode: input.currency_code,
      sessionId,
      phoneNumber: rawPhone,
    })

    return {
      id: charge.id,
      data: {
        id: charge.id,
        method: this.methodKind,
        mode: charge.mode,
        status: charge.status,
        amount: charge.amount,
        currency: charge.currency,
        merchant_transaction_id: charge.merchantTransactionId,
        phone_masked: charge.phoneMasked,
        reference: charge.reference,
      },
    }
  }

  async authorizePayment(
    input: AuthorizePaymentInput
  ): Promise<AuthorizePaymentOutput> {
    const data = (input.data ?? {}) as Record<string, unknown>
    const rawPhone =
      typeof data.phone_number === "string" ? data.phone_number : undefined

    if (this.methodKind === "GPO" && rawPhone) {
      const normalized = normalizeAngolaPhone(rawPhone)
      data.phone_masked = normalized.masked
    }

    const chargeId = typeof data.id === "string" ? data.id : undefined
    if (chargeId && !chargeId.startsWith("appypay_sim_") && this.client.isConfigured()) {
      const current = await this.client.getCharge(chargeId)
      const status = toMedusaStatus(current.status)
      return {
        status,
        data: {
          ...data,
          status: current.status,
          authorized_at: new Date().toISOString(),
        },
      }
    }

    // For Reference payments in sandbox/live prior to webhook payment, mark authorized
    // with awaiting_reference metadata so order is created with payment instructions.
    return {
      status: PaymentSessionStatus.AUTHORIZED,
      data: {
        ...data,
        status: this.methodKind === "REF" ? "AwaitingReference" : "Authorized",
        authorized_at: new Date().toISOString(),
      },
    }
  }

  async capturePayment(
    input: CapturePaymentInput
  ): Promise<CapturePaymentOutput> {
    return {
      data: {
        ...(input.data ?? {}),
        status: "Captured",
        captured_at: new Date().toISOString(),
      },
    }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    this.logger_?.info(
      `AppyPay refund requested for amount ${String(input.amount)} (${this.methodKind})`
    )
    return {
      data: {
        ...(input.data ?? {}),
        refunded_amount: Number(input.amount),
        refunded_at: new Date().toISOString(),
      },
    }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return {
      data: {
        ...(input.data ?? {}),
        status: "Canceled",
        canceled_at: new Date().toISOString(),
      },
    }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return {
      data: input.data ?? {},
    }
  }

  async getPaymentStatus(
    input: GetPaymentStatusInput
  ): Promise<GetPaymentStatusOutput> {
    const chargeId =
      typeof input.data?.id === "string" ? input.data.id : undefined
    if (chargeId && this.client.isConfigured() && !chargeId.startsWith("appypay_sim_")) {
      const charge = await this.client.getCharge(chargeId)
      return {
        status: toMedusaStatus(charge.status),
        data: {
          ...(input.data ?? {}),
          status: charge.status,
        },
      }
    }

    const rawStatus =
      typeof input.data?.status === "string" ? input.data.status : "Pending"
    return {
      status: toMedusaStatus(rawStatus),
      data: input.data ?? {},
    }
  }

  async retrievePayment(
    input: RetrievePaymentInput
  ): Promise<RetrievePaymentOutput> {
    return {
      data: input.data ?? {},
    }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const rawData = (input.data ?? {}) as Record<string, unknown>
    if (
      this.methodKind === "GPO" &&
      typeof rawData.phone_number === "string" &&
      rawData.phone_number.trim().length > 0
    ) {
      const normalized = normalizeAngolaPhone(rawData.phone_number)
      rawData.phone_masked = normalized.masked
    }

    return {
      data: {
        ...rawData,
        amount: Number(input.amount),
        currency: input.currency_code.toUpperCase(),
      },
    }
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const data = (payload.data ?? {}) as Record<string, unknown>
    const sessionId =
      typeof data.session_id === "string"
        ? data.session_id
        : typeof data.merchantTransactionId === "string"
          ? data.merchantTransactionId
          : ""
    const amount = Number(data.amount ?? 0)
    const rawStatus = String(data.status || "")
    const mapped = mapAppyPayStatusToMedusa(rawStatus)

    if (!sessionId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "AppyPay webhook missing session identifier."
      )
    }

    switch (mapped) {
      case "captured":
        return {
          action: PaymentActions.SUCCESSFUL,
          data: { session_id: sessionId, amount },
        }
      case "authorized":
        return {
          action: PaymentActions.AUTHORIZED,
          data: { session_id: sessionId, amount },
        }
      case "canceled":
        return {
          action: PaymentActions.CANCELED,
          data: { session_id: sessionId, amount },
        }
      case "error":
        return {
          action: PaymentActions.FAILED,
          data: { session_id: sessionId, amount },
        }
      default:
        return {
          action: PaymentActions.NOT_SUPPORTED,
          data: { session_id: sessionId, amount },
        }
    }
  }
}

export class AppyPayGpoProviderService extends AppyPayPaymentProviderBase {
  static identifier = "appypay-gpo"

  constructor(container: InjectedDependencies, options: AppyPayModuleOptions) {
    super(container, { ...options, method: "GPO" }, "GPO")
  }
}

export class AppyPayRefProviderService extends AppyPayPaymentProviderBase {
  static identifier = "appypay-ref"

  constructor(container: InjectedDependencies, options: AppyPayModuleOptions) {
    super(container, { ...options, method: "REF" }, "REF")
  }
}