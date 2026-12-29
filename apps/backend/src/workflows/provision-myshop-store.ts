import { Modules } from "@medusajs/framework/utils"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createRemoteLinkStep } from "@medusajs/medusa/core-flows"
import { MYSHOP_MODULE } from "../modules/myshop"
import { createMyshopStoreStep } from "./steps/create-myshop-store"
import { createStoreDomainStep } from "./steps/create-store-domain"
import { createThemeInstallationStep } from "./steps/create-theme-installation"
import { ensureStoreSalesChannelStep } from "./steps/ensure-store-sales-channel"

export type ProvisionMyshopStoreInput = {
  name: string
  slug: string
  primary_domain: string
  theme_id?: string
  theme_version?: string
  medusa_store_id?: string
  sales_channel_id?: string
  default_country_code?: string
  tagline?: string
  category?: string
}

export const provisionMyshopStoreWorkflow = createWorkflow(
  "provision-myshop-store",
  function (input: ProvisionMyshopStoreInput) {
    const channelInput = transform({ input }, (data) => ({
      store_name: data.input.name,
      store_slug: data.input.slug,
      sales_channel_id: data.input.sales_channel_id ?? null,
    }))
    const channelResult = ensureStoreSalesChannelStep(channelInput)

    const storeInput = transform({ input, channelResult }, (data) => ({
      name: data.input.name,
      slug: data.input.slug,
      primary_domain: data.input.primary_domain,
      medusa_store_id: data.input.medusa_store_id ?? null,
      sales_channel_id: data.channelResult.sales_channel_id,
      default_country_code: data.input.default_country_code ?? "dk",
    }))

    const store = createMyshopStoreStep(storeInput)

    const domainInput = transform({ store, input }, (data) => ({
      store_id: data.store.id,
      hostname: data.input.primary_domain,
    }))
    const domain = createStoreDomainStep(domainInput)

    const installationInput = transform({ store, input }, (data) => ({
      store_id: data.store.id,
      store_name: data.store.name,
      theme_id: data.input.theme_id ?? "sky-blue",
      theme_version: data.input.theme_version ?? "1.0.0",
      tagline: data.input.tagline,
    }))
    const installation = createThemeInstallationStep(installationInput)

    when(input, (data) => Boolean(data.medusa_store_id)).then(() => {
      const storeLinkData = transform({ store, input }, (data) => [
        {
          [MYSHOP_MODULE]: {
            myshop_store_id: data.store.id,
          },
          [Modules.STORE]: {
            store_id: data.input.medusa_store_id!,
          },
        },
      ])
      createRemoteLinkStep(storeLinkData)
    })

    const scLinkData = transform({ store, channelResult }, (data) => [
      {
        [MYSHOP_MODULE]: {
          myshop_store_id: data.store.id,
        },
        [Modules.SALES_CHANNEL]: {
          sales_channel_id: data.channelResult.sales_channel_id,
        },
      },
    ])
    createRemoteLinkStep(scLinkData).config({
      name: "link-myshop-store-sales-channel",
    })

    return new WorkflowResponse({
      store,
      domain,
      installation,
    })
  }
)

export default provisionMyshopStoreWorkflow
