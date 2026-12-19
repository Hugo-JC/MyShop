import { AbstractNotificationProviderService } from "@medusajs/framework/utils"
import type {
  Logger,
  ProviderSendNotificationDTO,
  ProviderSendNotificationResultsDTO,
} from "@medusajs/framework/types"
import { getBackendEnv } from "../../lib/env"
import {
  type OrderNotificationData,
  sendResendEmail,
} from "../../lib/notifications"

export type ResendNotificationOptions = {
  apiKey?: string
  fromEmail?: string
  fromName?: string
}

type InjectedDependencies = {
  logger?: Logger
}

class ResendNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "resend-notification"

  protected readonly options_: ResendNotificationOptions
  protected readonly logger_?: Logger

  constructor(
    container: InjectedDependencies,
    options: ResendNotificationOptions = {}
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

    const result = await sendResendEmail({
      to: notification.to,
      template: notification.template || "order-confirmation",
      data,
      apiKey: this.options_.apiKey || env.RESEND_API_KEY,
      fromEmail: this.options_.fromEmail || env.RESEND_FROM_EMAIL,
      fromName: this.options_.fromName || env.RESEND_FROM_NAME,
    })

    this.logger_?.info(
      `Resend email (${notification.template}) -> ${result.mode} [${result.id}]`
    )

    return { id: result.id }
  }
}

export default ResendNotificationProviderService