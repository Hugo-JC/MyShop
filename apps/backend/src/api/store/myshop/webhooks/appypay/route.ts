import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  mapAppyPayStatusToMedusa,
  verifyAppyPayWebhookSignature,
} from "../../../../../lib/appypay"
import { getBackendEnv } from "../../../../../lib/env"

const AppyPayWebhookBodySchema = z.object({
  id: z.string().trim().min(1),
  merchantTransactionId: z.string().trim().optional(),
  session_id: z.string().trim().optional(),
  status: z.string().trim().min(1),
  amount: z.coerce.number().nonnegative().optional(),
  currency: z.string().trim().optional(),
  reference: z
    .object({
      entity: z.string().trim().optional(),
      referenceNumber: z.string().trim().optional(),
    })
    .optional(),
})

const processedWebhookKeys = new Set<string>()

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const env = getBackendEnv()
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

  const rawBody =
    typeof req.rawBody === "string" || Buffer.isBuffer(req.rawBody)
      ? req.rawBody
      : JSON.stringify(req.body ?? {})

  const signatureHeader =
    (req.headers["x-appypay-signature"] as string | undefined) ||
    (req.headers["x-signature"] as string | undefined)

  if (env.NODE_ENV === "production" && !env.APPYPAY_WEBHOOK_SECRET) {
    logger.error("AppyPay webhook rejected: APPYPAY_WEBHOOK_SECRET is unset in production.")
    return res.status(503).json({
      error: "Webhook signature verification not configured",
    })
  }

  if (env.APPYPAY_WEBHOOK_SECRET) {
    const valid = verifyAppyPayWebhookSignature(
      rawBody,
      signatureHeader,
      env.APPYPAY_WEBHOOK_SECRET
    )
    if (!valid) {
      return res.status(401).json({ error: "Assinatura AppyPay invalida" })
    }
  }

  const parsed = AppyPayWebhookBodySchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({
      error: "Payload de webhook AppyPay invalido",
      details: parsed.error.issues.map((i) => i.message),
    })
  }

  const eventKey = `${parsed.data.id}:${parsed.data.status.toLowerCase()}`
  if (processedWebhookKeys.has(eventKey)) {
    return res.status(200).json({ received: true, duplicate: true })
  }
  if (processedWebhookKeys.size > 2000) {
    processedWebhookKeys.clear()
  }
  processedWebhookKeys.add(eventKey)

  const mappedStatus = mapAppyPayStatusToMedusa(parsed.data.status)

  if (parsed.data.session_id) {
    try {
      const eventBus = req.scope.resolve(Modules.EVENT_BUS)
      await eventBus.emit([
        {
          name: "payment.webhook_received",
          data: {
            provider: "appypay-gpo_appypay",
            payload: {
              data: parsed.data as unknown as Record<string, unknown>,
              rawData: rawBody,
              headers: req.headers as Record<string, unknown>,
            },
          },
        },
      ])
    } catch (error) {
      logger.warn(
        `AppyPay webhook processing notice: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }

  return res.status(200).json({
    received: true,
    charge_id: parsed.data.id,
    mapped_status: mappedStatus,
  })
}