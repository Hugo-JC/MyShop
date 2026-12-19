import { AbstractNotificationProviderService } from "@medusajs/framework/utils"
import type {
  Logger,
  ProviderSendNotificationDTO,
  ProviderSendNotificationResultsDTO,
} from "@medusajs/framework/types"
import { getBackendEnv } from "../../lib/env"
import {
  type OrderNotificationData,
  sendWhatsAppCloudMessage,
} from "../../lib/notifications"

export type WhatsAppNotificationOptions = {
  accessToken?: string
  phoneNumberId?: string
  apiVersion?: string
  defaultTemplate?: string
  templateLanguage?: string
}

type InjectedDependencies = {
  logger?: Logger
}

class WhatsAppNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "whatsapp-notification"

  protected readonly options_: WhatsAppNotificationOptions
  protected readonly logger_?: Logger

  constructor(
    container: InjectedDependencies,
    options: WhatsAppNotificationOptions = {}
  ) {
    super()
    this.logger_ = container.logger
    this.options_ = options
  }

  async send(
    notification: ProviderSendNotificationDTO
  ): Promise<ProviderSendNotificationResultsDTO> {
    const env = getBackendEnv()
    const data = (notification.data ?? {}) as OrderNotificationData

    const result = await sendWhatsAppCloudMessage({
      to: notification.to,
      template: notification.template || "order-confirmation",
      data,
      accessToken: this.options_.accessToken || env.WHATSAPP_ACCESS_TOKEN,
      phoneNumberId:
        this.options_.phoneNumberId || env.WHATSAPP_PHONE_NUMBER_ID,
      apiVersion: this.options_.apiVersion || env.WHATSAPP_API_VERSION,
      metaTemplateName:
        this.options_.defaultTemplate || env.WHATSAPP_DEFAULT_TEMPLATE,
      languageCode:
        this.options_.templateLanguage || env.WHATSAPP_TEMPLATE_LANGUAGE,
    })

    this.logger_?.info(
      `WhatsApp notification (${notification.template}) -> ${result.mode} [${result.id}]`
    )

    return { id: result.id }
  }
}

export default WhatsAppNotificationProviderService