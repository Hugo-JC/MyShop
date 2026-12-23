import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { AppyPayClient } from "../../../../../../lib/appypay"
import { getBackendEnv } from "../../../../../../lib/env"

export async function POST(
  _req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const env = getBackendEnv()
  const client = new AppyPayClient({
    authUrl: env.APPYPAY_AUTH_URL,
    baseUrl: env.APPYPAY_BASE_URL,
    clientId: env.APPYPAY_CLIENT_ID,
    clientSecret: env.APPYPAY_CLIENT_SECRET,
    resource: env.APPYPAY_RESOURCE,
    gpoPaymentMethod: env.APPYPAY_GPO_PAYMENT_METHOD,
    refPaymentMethod: env.APPYPAY_REF_PAYMENT_METHOD,
    entity: env.APPYPAY_ENTITY,
    allowSimulation: env.NODE_ENV !== "production",
  })

  try {
    const result = await client.testAuthConnectivity()
    return res.status(200).json(result)
  } catch (error) {
    return res.status(502).json({
      ok: false,
      mode: "live",
      message:
        error instanceof Error
          ? error.message
          : "Falha ao testar autenticacao AppyPay.",
    })
  }
}
