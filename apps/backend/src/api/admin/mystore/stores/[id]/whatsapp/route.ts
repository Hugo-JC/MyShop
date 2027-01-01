import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getBackendEnv } from "../../../../../../lib/env"
import { tryNormalizeWhatsAppDigits } from "../../../../../../lib/phone"
import { getAdminActorId, isStoreOwnedBy } from "../../../../../../lib/store-ownership"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../modules/myshop/service"
import { updateStoreWhatsAppSettingsWorkflow } from "../../../../../../workflows/update-store-whatsapp-settings"
import type { StoreWhatsAppSettingsSchema } from "../../../middlewares"

async function loadOwnedStore(req: AuthenticatedMedusaRequest) {
  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }
  const storeId = typeof req.params.id === "string" ? req.params.id.trim() : ""
  if (!storeId || storeId.length > 128 || /[\s/\\]/.test(storeId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Identificador de loja invalido.")
  }
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: storeId, owner_user_id: actorId },
    { select: ["id", "name", "slug", "owner_user_id"], take: 1 }
  )
  if (!isStoreOwnedBy(store, actorId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }
  return { store, myshopService }
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { store, myshopService } = await loadOwnedStore(req)
  const [installation] = await myshopService.listThemeInstallations(
    { store_id: store.id, status: "active" },
    { select: ["id", "settings_json"], take: 1 }
  )

  const settings = (installation?.settings_json ?? {}) as Record<string, unknown>
  const env = getBackendEnv()

  const rawPhone =
    typeof settings.whatsapp_phone === "string" ? settings.whatsapp_phone : ""
  const rawEmail =
    typeof settings.alert_email === "string" ? settings.alert_email : ""
  const autoAlertEnabled = settings.auto_alert_enabled !== false

  return res.status(200).json({
    store_id: store.id,
    store_name: store.name,
    checkout_mode: env.CHECKOUT_MODE,
    whatsapp_phone: rawPhone,
    alert_email: rawEmail,
    auto_alert_enabled: autoAlertEnabled,
    env_fallback_phone_configured: Boolean(env.WHATSAPP_DEFAULT_ORDER_PHONE?.trim()),
    env_fallback_email_configured: Boolean(env.WHATSAPP_ADMIN_ALERT_EMAIL?.trim()),
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<StoreWhatsAppSettingsSchema>,
  res: MedusaResponse
) {
  const { store } = await loadOwnedStore(req)
  const body = req.validatedBody

  const trimmedPhone = body.whatsapp_phone?.trim() ?? ""
  let normalizedPhone: string | null = null
  if (trimmedPhone) {
    normalizedPhone = tryNormalizeWhatsAppDigits(trimmedPhone)
    if (!normalizedPhone) {
      return res.status(400).json({
        type: "invalid_whatsapp_phone",
        message: "Numero de WhatsApp invalido. Indique um numero valido (ex: +244 923 000 000).",
      })
    }
  }

  const trimmedEmail = typeof body.alert_email === "string" ? body.alert_email.trim() : ""
  if (trimmedEmail && (trimmedEmail.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(trimmedEmail))) {
    return res.status(400).json({
      type: "invalid_alert_email",
      message: "E-mail de alerta invalido.",
    })
  }
  const normalizedEmail = trimmedEmail || null

  const { result } = await updateStoreWhatsAppSettingsWorkflow(req.scope).run({
    input: {
      store_id: store.id,
      whatsapp_phone: normalizedPhone,
      alert_email: normalizedEmail,
      auto_alert_enabled: body.auto_alert_enabled ?? true,
    },
  })

  return res.status(200).json({
    ok: true,
    ...result,
    checkout_mode: getBackendEnv().CHECKOUT_MODE,
  })
}
