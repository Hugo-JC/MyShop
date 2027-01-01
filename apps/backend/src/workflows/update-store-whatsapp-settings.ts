import { MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { publishStoreEvent } from "../lib/realtime-events"
import { invalidateStoreCaches } from "../lib/store-sync"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"

export type UpdateStoreWhatsAppSettingsInput = {
  store_id: string
  whatsapp_phone: string | null
  alert_email: string | null
  auto_alert_enabled: boolean
}

export type UpdateStoreWhatsAppSettingsResult = {
  store_id: string
  whatsapp_phone: string | null
  alert_email: string | null
  auto_alert_enabled: boolean
  updated_at: string
}

const updateStoreWhatsAppSettingsStep = createStep(
  "update-store-whatsapp-settings",
  async (input: UpdateStoreWhatsAppSettingsInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    const [installation] = await myshopService.listThemeInstallations(
      { store_id: input.store_id, status: "active" },
      { take: 1 }
    )

    if (!installation) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Nenhuma instalacao de tema ativa encontrada para esta loja."
      )
    }

    const currentSettings = (installation.settings_json ?? {}) as Record<
      string,
      unknown
    >
    const currentDraftSettings = (installation.draft_settings_json ?? {}) as Record<
      string,
      unknown
    >

    const patch: Record<string, unknown> = {
      whatsapp_phone: input.whatsapp_phone,
      alert_email: input.alert_email,
      auto_alert_enabled: input.auto_alert_enabled,
    }

    await myshopService.updateThemeInstallations({
      id: installation.id,
      settings_json: {
        ...currentSettings,
        ...patch,
      },
      draft_settings_json: {
        ...currentDraftSettings,
        ...patch,
      },
    })

    await invalidateStoreCaches(input.store_id)
    publishStoreEvent({
      storeId: input.store_id,
      type: "theme.published",
    })

    return new StepResponse<UpdateStoreWhatsAppSettingsResult>({
      store_id: input.store_id,
      whatsapp_phone: input.whatsapp_phone,
      alert_email: input.alert_email,
      auto_alert_enabled: input.auto_alert_enabled,
      updated_at: new Date().toISOString(),
    })
  }
)

export const updateStoreWhatsAppSettingsWorkflow = createWorkflow(
  "update-store-whatsapp-settings",
  function (input: UpdateStoreWhatsAppSettingsInput) {
    const result = updateStoreWhatsAppSettingsStep(input)
    return new WorkflowResponse(result)
  }
)
