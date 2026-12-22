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
import { getRateLimitRedis } from "../../../../../lib/security"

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

const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24
const processedWebhookKeys = new Map<string, number>()

async function claimWebhookEventKey(key: string): Promise<boolean> {
  const redis = getRateLimitRedis()
  if (redis) {
    try {
      const result = await redis.set(
        `appypay:wh:${key}`,
        "1",
        "EX",
        IDEMPOTENCY_TTL_SECONDS,
        "NX"
      )
      return result === "OK"
    } catch {
      // Fallback to bounded in-memory TTL map when Redis is unavailable
    }
  }
  const now = Date.now()
  if (processedWebhookKeys.size > 5000) {
    for (const [k, exp] of processedWebhookKeys.entries()) {
      if (exp <= now) processedWebhookKeys.delete(k)
    }
  }
  const existingExp = processedWebhookKeys.get(key)
  if (existingExp && existingExp > now) {
    return false
  }
  processedWebhookKeys.set(key, now + IDEMPOTENCY_TTL_SECONDS * 1000)
  return true
}

async function releaseWebhookEventKey(key: string): Promise<void> {
  const redis = getRateLimitRedis()
  if (redis) {
    try {
      await redis.del(`appypay:wh:${key}`)
    } catch {
      // ignore
    }
  }
  processedWebhookKeys.delete(key)
}

function sanitizeWebhookHeaders(
  headers: Record<string, unknown>
): Record<string, unknown> {
  const blocked = new Set([
    "authorization",
    "cookie",
    "x-appypay-signature",
    "x-signature",
    "x-mystore-ssr-auth",
  ])
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(headers)) {
    if (!blocked.has(k.toLowerCase())) {
      out[k] = v
    }
  }
  return out
}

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
  const claimed = await claimWebhookEventKey(eventKey)
  if (!claimed) {
    return res.status(200).json({ received: true, duplicate: true })
  }

  const mappedStatus = mapAppyPayStatusToMedusa(parsed.data.status)
  const provider = parsed.data.reference?.referenceNumber
    ? "appypay-ref_appypay"
    : "appypay-gpo_appypay"

  if (parsed.data.session_id || parsed.data.merchantTransactionId) {
    try {
      const eventBus = req.scope.resolve(Modules.EVENT_BUS)
      await eventBus.emit([
        {
          name: "payment.webhook_received",
          data: {
            provider,
            payload: {
              data: parsed.data as unknown as Record<string, unknown>,
              rawData: rawBody,
              headers: sanitizeWebhookHeaders(req.headers as Record<string, unknown>),
            },
          },
        },
      ])
    } catch (error) {
      await releaseWebhookEventKey(eventKey)
      logger.error(
        `AppyPay webhook processing failed: ${error instanceof Error ? error.message : String(error)}`
      )
      return res.status(500).json({
        error: "Falha ao processar evento de webhook AppyPay.",
      })
    }
  }

  return res.status(200).json({
    received: true,
    charge_id: parsed.data.id,
    provider,
    mapped_status: mappedStatus,
  })
}