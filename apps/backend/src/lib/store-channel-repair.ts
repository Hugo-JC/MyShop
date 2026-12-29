import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createSalesChannelsWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateSalesChannelsWorkflow,
} from "@medusajs/medusa/core-flows"
import { MYSHOP_MODULE } from "../modules/myshop"
import type MyshopModuleService from "../modules/myshop/service"
import { invalidateCachePrefix } from "./cache"
import {
  DEDICATED_SALES_CHANNEL_DESCRIPTION_PREFIX,
  isDedicatedSalesChannelForStore,
} from "./store-cleanup"

/**
 * Makes sure a MyShop store has a sales channel that is truly its own:
 *
 * - exactly one store points at it (a store sharing a channel with an older
 *   store gets a brand-new channel; the older store keeps its products),
 * - it is not a Medusa default channel of another store (global catalogue),
 * - it carries the store's current name/slug (renames used to break this),
 * - the `myshop_store ↔ sales_channel` link exists,
 * - every publishable key can read it (otherwise /store/products fails).
 *
 * It never moves products between channels. Safe to run repeatedly.
 */

export type ChannelRepairResult = {
  store_id: string
  sales_channel_id: string | null
  actions: string[]
}

type StoreRow = {
  id: string
  name: string
  slug: string
  sales_channel_id?: string | null
  medusa_store_id?: string | null
  created_at?: string | Date | null
}

type GraphQuery = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data?: any[] }>
}

export function expectedChannelIdentity(store: { name: string; slug: string }) {
  return {
    name: `${store.name} (${store.slug})`,
    description: `${DEDICATED_SALES_CHANNEL_DESCRIPTION_PREFIX}${store.slug}`,
  }
}

/** Oldest store first; ties broken by id so the choice is stable. */
export function pickChannelOwner<T extends { id: string; created_at?: string | Date | null }>(
  stores: T[]
): T | null {
  if (!stores.length) return null
  return [...stores].sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0
    return ta - tb || a.id.localeCompare(b.id)
  })[0]
}

async function linkToPublishableKeys(container: MedusaContainer, channelId: string) {
  const query = container.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
  const { data: keys } = await query.graph({
    entity: "api_key",
    fields: ["id", "type", "revoked_at", "sales_channels.id"],
    filters: { type: "publishable" },
  })
  for (const key of keys ?? []) {
    if (key.revoked_at) continue
    const linked = (key.sales_channels ?? []).some((c: any) => c?.id === channelId)
    if (linked) continue
    try {
      await linkSalesChannelsToApiKeyWorkflow(container).run({
        input: { id: key.id, add: [channelId] },
      })
    } catch {
      // A key that cannot be updated must not block the others.
    }
  }
}

/**
 * Guarantees the store's sales channel is linked to at least one Medusa stock
 * location. Without this link, `@medusajs/core-flows`'s
 * `list-shipping-options-for-cart` throws:
 *   `TypeError: Cannot read properties of undefined (reading 'stock_locations')`
 * causing HTTP 500 on `/store/shipping-options` and breaking checkout/cart.
 */
export async function ensureChannelLinkedToStockLocation(
  container: MedusaContainer,
  channelId: string
): Promise<{ linked: boolean; createdLocation: boolean; locationId: string | null }> {
  if (!channelId) {
    return { linked: false, createdLocation: false, locationId: null }
  }

  const query = container.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "sales_channels.id"],
  })

  const allLocations = (locations ?? []) as Array<{
    id: string
    name?: string | null
    sales_channels?: Array<{ id?: string | null }> | null
  }>

  const alreadyLinked = allLocations.find((loc) =>
    (loc.sales_channels ?? []).some((sc) => sc?.id === channelId)
  )
  if (alreadyLinked) {
    return { linked: false, createdLocation: false, locationId: alreadyLinked.id }
  }

  let targetLocationId = allLocations[0]?.id ?? null
  let createdLocation = false

  if (!targetLocationId) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          {
            name: "Armazém Principal",
            address: {
              address_1: "Luanda",
              city: "Luanda",
              country_code: "AO",
            },
          },
        ],
      },
    })
    targetLocationId = result?.[0]?.id ?? null
    createdLocation = Boolean(targetLocationId)
  }

  if (!targetLocationId) {
    return { linked: false, createdLocation: false, locationId: null }
  }

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: {
      id: targetLocationId,
      add: [channelId],
    },
  })

  return { linked: true, createdLocation, locationId: targetLocationId }
}

async function createDedicatedChannel(container: MedusaContainer, store: StoreRow) {
  const identity = expectedChannelIdentity(store)
  const { result } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [{ ...identity, is_disabled: false }],
    },
  })
  return result[0].id as string
}

export async function repairStoreSalesChannel(
  container: MedusaContainer,
  storeId: string
): Promise<ChannelRepairResult> {
  const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const query = container.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const actions: string[] = []

  const [store] = (await myshopService.listMyshopStores(
    { id: storeId },
    {
      select: ["id", "name", "slug", "sales_channel_id", "medusa_store_id", "created_at"],
      take: 1,
    }
  )) as StoreRow[]
  if (!store) return { store_id: storeId, sales_channel_id: null, actions }

  let channelId = store.sales_channel_id ?? null
  let channel: { id: string; name?: string | null; description?: string | null } | null = null

  if (channelId) {
    const { data } = await query.graph({
      entity: "sales_channel",
      fields: ["id", "name", "description"],
      filters: { id: channelId },
    })
    channel = data?.[0] ?? null
    if (!channel) {
      actions.push("channel_missing")
      channelId = null
    }
  }

  if (channelId) {
    // Shared with another store? The oldest store keeps it.
    const sharing = (await myshopService.listMyshopStores(
      { sales_channel_id: channelId },
      { select: ["id", "created_at"], take: 50 }
    )) as StoreRow[]
    const owner = pickChannelOwner(sharing)
    if (sharing.length > 1 && owner?.id !== store.id) {
      actions.push("channel_shared")
      channelId = null
    }
  }

  if (channelId) {
    // The default channel of a *different* Medusa store holds that store's
    // catalogue; never hand it to this tenant.
    const { data: medusaStores } = await query.graph({
      entity: "store",
      fields: ["id", "default_sales_channel_id"],
      filters: { default_sales_channel_id: channelId },
    })
    const foreignDefault = (medusaStores ?? []).some(
      (row: any) => row?.id && row.id !== store.medusa_store_id
    )
    if (foreignDefault) {
      actions.push("channel_is_foreign_default")
      channelId = null
    }
  }

  const previousChannelId = store.sales_channel_id ?? null

  if (!channelId) {
    channelId = await createDedicatedChannel(container, store)
    channel = { id: channelId, ...expectedChannelIdentity(store) }
    await myshopService.updateMyshopStores({ id: store.id, sales_channel_id: channelId })
    actions.push("channel_created")
  } else if (channel && !isDedicatedSalesChannelForStore(channel, store)) {
    const description = (channel.description ?? "").trim()
    const isMedusaDefaultOfThisStore = await (async () => {
      if (!store.medusa_store_id) return false
      const { data } = await query.graph({
        entity: "store",
        fields: ["id", "default_sales_channel_id"],
        filters: { id: store.medusa_store_id },
      })
      return data?.[0]?.default_sales_channel_id === channelId
    })()
    // Keep a flagship store's Medusa default channel name as is; it is
    // accepted by the resolver. Anything else gets the store's identity.
    if (!isMedusaDefaultOfThisStore || description.startsWith(DEDICATED_SALES_CHANNEL_DESCRIPTION_PREFIX)) {
      await updateSalesChannelsWorkflow(container).run({
        input: {
          selector: { id: channelId },
          update: expectedChannelIdentity(store),
        },
      })
      actions.push("channel_renamed")
    }
  }

  // Remote link store ↔ channel
  const { data: linkedRows } = await query.graph({
    entity: "myshop_store",
    fields: ["id", "sales_channel.id"],
    filters: { id: store.id },
  })
  const linkedRaw = linkedRows?.[0]?.sales_channel
  const linkedIds: string[] = (Array.isArray(linkedRaw) ? linkedRaw : linkedRaw ? [linkedRaw] : [])
    .map((row: any) => row?.id)
    .filter(Boolean)

  for (const staleId of linkedIds.filter((id) => id !== channelId)) {
    try {
      await link.dismiss({
        [MYSHOP_MODULE]: { myshop_store_id: store.id },
        [Modules.SALES_CHANNEL]: { sales_channel_id: staleId },
      })
      actions.push("stale_link_removed")
    } catch {
      // already gone
    }
  }
  if (!linkedIds.includes(channelId)) {
    await link.create({
      [MYSHOP_MODULE]: { myshop_store_id: store.id },
      [Modules.SALES_CHANNEL]: { sales_channel_id: channelId },
    })
    actions.push("link_created")
  }

  await linkToPublishableKeys(container, channelId)

  try {
    const stockLink = await ensureChannelLinkedToStockLocation(container, channelId)
    if (stockLink.createdLocation) {
      actions.push("stock_location_created")
    }
    if (stockLink.linked) {
      actions.push("stock_location_linked")
    }
  } catch (err) {
    console.error(
      "[store-channel-repair] Failed to link stock location:",
      channelId,
      err instanceof Error ? err.message : err
    )
  }

  if (actions.length || previousChannelId !== channelId) {
    await invalidateCachePrefix("mystore:tenant-resolve:")
  }

  return { store_id: store.id, sales_channel_id: channelId, actions }
}
