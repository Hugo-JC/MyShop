import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getBackendEnv } from "../../../../lib/env"
import { resolveStoreWhatsAppNumber } from "../../../../lib/order-lifecycle"
import { resolveRequestTenant } from "../../../../lib/tenant-guard"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { registerWhatsAppOrderWorkflow } from "../../../../workflows/register-whatsapp-order"
import type { WhatsAppOrderSchema } from "../middlewares"

export async function POST(
  req: MedusaRequest<WhatsAppOrderSchema>,
  res: MedusaResponse
) {
  const tenant = await resolveRequestTenant(req)
  if (!tenant) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Loja ativa nao encontrada para registar o pedido."
    )
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [installation] = await myshopService.listThemeInstallations(
    { store_id: tenant.id, status: "active" },
    { select: ["id", "settings_json"], take: 1 }
  )

  const merchantWhatsApp = resolveStoreWhatsAppNumber(
    (installation?.settings_json as Record<string, unknown> | null) ?? null,
    getBackendEnv().WHATSAPP_DEFAULT_ORDER_PHONE
  )

  const body = req.validatedBody
  const { result } = await registerWhatsAppOrderWorkflow(req.scope).run({
    input: {
      cart_id: body.cart_id,
      store_id: tenant.id,
      store_name: tenant.name,
      store_sales_channel_id: tenant.sales_channel_id,
      default_country_code: tenant.default_country_code || "ao",
      merchant_whatsapp_phone: merchantWhatsApp,
      customer_name: body.customer_name,
      customer_phone: body.customer_phone,
      customer_email: body.customer_email || null,
      address_line: body.address_line,
      city: body.city,
      province: body.province || null,
      delivery_notes: body.delivery_notes || null,
    },
  })

  return res.status(201).json({
    ok: true,
    order: result,
  })
}
