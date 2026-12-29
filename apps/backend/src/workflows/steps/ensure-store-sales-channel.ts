import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  createSalesChannelsWorkflow,
  deleteSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import { ensureChannelLinkedToStockLocation } from "../../lib/store-channel-repair"

type EnsureStoreSalesChannelInput = {
  store_name: string
  store_slug: string
  sales_channel_id?: string | null
}

type EnsureSalesChannelCompensation = {
  createdSalesChannelId: string | null
}

export const ensureStoreSalesChannelStep = createStep(
  "ensure-store-sales-channel",
  async (input: EnsureStoreSalesChannelInput, { container }) => {
    if (input.sales_channel_id) {
      // Never hand a new store a channel another MyShop store already sells in.
      const myshopService = container.resolve<{
        listMyshopStores: (
          filters: Record<string, unknown>,
          config?: Record<string, unknown>
        ) => Promise<{ id: string }[]>
      }>("myshop")
      const taken = await myshopService.listMyshopStores(
        { sales_channel_id: input.sales_channel_id },
        { select: ["id"], take: 1 }
      )
      if (taken.length) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "Este canal de vendas já pertence a outra loja. Cada loja precisa do seu próprio canal."
        )
      }
      try {
        await ensureChannelLinkedToStockLocation(container, input.sales_channel_id)
      } catch {
        // Non-fatal during bootstrap; can be reconciled via repairStoreSalesChannel
      }
      return new StepResponse(
        { sales_channel_id: input.sales_channel_id },
        { createdSalesChannelId: null } as EnsureSalesChannelCompensation
      )
    }

    const { result } = await createSalesChannelsWorkflow(container).run({
      input: {
        salesChannelsData: [
          {
            name: `${input.store_name} (${input.store_slug})`,
            description: `Dedicated sales channel for MyShop tenant ${input.store_slug}`,
            is_disabled: false,
          },
        ],
      },
    })

    const channel = result[0]

    // Link the tenant sales channel to active publishable API keys so shared storefront requests can target it
    try {
      const query = container.resolve<{
        graph: (args: Record<string, unknown>) => Promise<{ data?: Array<{ id: string; revoked_at?: string | null }> }>
      }>(ContainerRegistrationKeys.QUERY)
      const { data: apiKeys } = await query.graph({
        entity: "api_key",
        fields: ["id", "type", "revoked_at"],
        filters: { type: "publishable" },
      })

      const activePublishableKeys = (apiKeys ?? []).filter(
        (key) => !key.revoked_at
      )

      await Promise.all(
        activePublishableKeys.map((key: { id: string }) =>
          linkSalesChannelsToApiKeyWorkflow(container).run({
            input: {
              id: key.id,
              add: [channel.id],
            },
          })
        )
      )
    } catch {
      // Non-fatal if no publishable keys exist yet during bootstrap
    }

    // Link the channel to a stock location so shipping-options and cart flows never crash
    try {
      await ensureChannelLinkedToStockLocation(container, channel.id)
    } catch {
      // Non-fatal during bootstrap; can be reconciled via repairStoreSalesChannel
    }

    return new StepResponse(
      { sales_channel_id: channel.id },
      { createdSalesChannelId: channel.id } as EnsureSalesChannelCompensation
    )
  },
  async (compensation, { container }) => {
    if (!compensation?.createdSalesChannelId) {
      return
    }
    try {
      await deleteSalesChannelsWorkflow(container).run({
        input: { ids: [compensation.createdSalesChannelId] },
      })
    } catch {
      // Ignore cleanup failures if channel was already removed
    }
  }
)
