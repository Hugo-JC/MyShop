import { backfillCustomerStoreLinks } from "./admin-tenant-entities"
import { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  bumpCacheNamespaceVersion,
  bumpStoreCatalogVersion,
  deleteCachedKey,
  invalidateCachePrefix,
} from "./cache"
import { notifyStorefrontRevalidate } from "./storefront-revalidate"
import {
  deriveUniqueStoreSlug,
  findDuplicateStoreName,
  validateStoreSlug,
} from "./tenant-slug"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"
import { repairStoreSalesChannel } from "./store-channel-repair"
import provisionMyshopStoreWorkflow from "../workflows/provision-myshop-store"

const PLACEHOLDER_STORE_NAMES = new Set([
  "mystore",
  "medusa store",
  "flagship store",
  "myshop",
  "default store",
])

type MedusaStoreRecord = {
  id: string
  name: string
  default_sales_channel_id?: string | null
}

async function linkChannelToPublishableKeys(
  container: MedusaContainer,
  salesChannelId: string
): Promise<void> {
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: apiKeys } = await query.graph({
      entity: "api_key",
      fields: ["id", "type", "revoked_at"],
      filters: { type: "publishable" },
    })
    const activeKeys = (apiKeys ?? []).filter((key) => !key.revoked_at)
    await Promise.all(
      activeKeys.map((key: { id: string }) =>
        linkSalesChannelsToApiKeyWorkflow(container).run({
          input: {
            id: key.id,
            add: [salesChannelId],
          },
        })
      )
    )
  } catch {
    // Non-fatal during bootstrap if publishable keys do not exist yet
  }
}

export async function ensureDedicatedSalesChannelForStore(
  container: MedusaContainer,
  store: {
    id: string
    name: string
    slug: string
    sales_channel_id?: string | null
  },
  takenChannelIds: Set<string>,
  preferredChannelId?: string | null
): Promise<string> {
  if (
    store.sales_channel_id &&
    !takenChannelIds.has(store.sales_channel_id)
  ) {
    takenChannelIds.add(store.sales_channel_id)
    await linkChannelToPublishableKeys(container, store.sales_channel_id)
    return store.sales_channel_id
  }

  if (preferredChannelId && !takenChannelIds.has(preferredChannelId)) {
    takenChannelIds.add(preferredChannelId)
    await linkChannelToPublishableKeys(container, preferredChannelId)
    return preferredChannelId
  }

  const { result } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [
        {
          name: `${store.name} (${store.slug})`,
          description: `Dedicated sales channel for MyShop tenant ${store.slug}`,
          is_disabled: false,
        },
      ],
    },
  })

  const channelId = result[0].id
  takenChannelIds.add(channelId)
  await linkChannelToPublishableKeys(container, channelId)
  return channelId
}

export async function invalidateStoreCaches(
  storeId?: string,
  storeSlug?: string,
  reason = "store.synced"
): Promise<void> {
  const cleanSlug = storeSlug?.trim().toLowerCase()
  const tasks: Promise<unknown>[] = [
    bumpCacheNamespaceVersion("admin-stores"),
    deleteCachedKey("myshop:store:public-directory"),
    notifyStorefrontRevalidate({
      storeId,
      storeSlug: cleanSlug,
      reason,
      purgeRegions: !storeId,
      global: !storeId,
    }),
  ]

  if (storeId) {
    tasks.push(bumpStoreCatalogVersion(storeId))
    tasks.push(invalidateCachePrefix(`mystore:theme:${storeId}`))
    if (cleanSlug) {
      tasks.push(deleteCachedKey(`mystore:tenant-resolve:slug:${cleanSlug}`))
    } else {
      tasks.push(invalidateCachePrefix("mystore:tenant-resolve:"))
    }
  } else {
    tasks.push(bumpCacheNamespaceVersion("catalog"))
    tasks.push(invalidateCachePrefix("mystore:tenant-resolve:"))
  }

  await Promise.allSettled(tasks)
}

export async function syncThemeBrandName(
  myshopService: MyshopModuleService,
  storeId: string,
  storeName: string
): Promise<void> {
  const installations = await myshopService.listThemeInstallations(
    { store_id: storeId, status: "active" },
    { take: 1 }
  )
  const inst = installations[0]
  if (!inst) return

  const updateJsonBrand = (
    raw: Record<string, unknown> | null | undefined
  ): Record<string, unknown> | undefined => {
    if (!raw || typeof raw !== "object") return undefined
    const brand =
      raw.brand && typeof raw.brand === "object"
        ? { ...(raw.brand as Record<string, unknown>), store_name: storeName }
        : { store_name: storeName }
    const footer =
      raw.footer && typeof raw.footer === "object"
        ? {
            ...(raw.footer as Record<string, unknown>),
            copyright_owner: storeName,
          }
        : { show_mindshop_signature: true, copyright_owner: storeName }
    return {
      ...raw,
      brand,
      footer,
    }
  }

  const nextSettings = updateJsonBrand(
    inst.settings_json as Record<string, unknown> | null
  )
  const nextDraft = updateJsonBrand(
    inst.draft_settings_json as Record<string, unknown> | null
  )

  await myshopService.updateThemeInstallations({
    id: inst.id,
    ...(nextSettings ? { settings_json: nextSettings } : {}),
    ...(nextDraft ? { draft_settings_json: nextDraft } : {}),
  })
}

export async function syncMedusaStoreRecord(
  container: MedusaContainer,
  medusaStore: MedusaStoreRecord
): Promise<{ action: "created" | "updated" | "skipped"; store_id?: string }> {
  const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const allStores = await myshopService.listMyshopStores({}, { take: 200 })

  let matched = allStores.find((s) => s.medusa_store_id === medusaStore.id)

  if (!matched && medusaStore.default_sales_channel_id) {
    matched = allStores.find(
      (s) => s.sales_channel_id === medusaStore.default_sales_channel_id
    )
  }

  const normalizedIncomingName = medusaStore.name?.trim() || "Nova Loja"
  const isIncomingPlaceholder = PLACEHOLDER_STORE_NAMES.has(
    normalizedIncomingName.toLowerCase()
  )

  // Match the first unlinked flagship/default store if merchant just renamed the starter Medusa store
  if (!matched) {
    const unlinkedFlagship = allStores.find(
      (s) => !s.medusa_store_id && s.slug === "flagship-store"
    )
    if (unlinkedFlagship) {
      matched = unlinkedFlagship
    }
  }

  const takenSlugs = new Set(allStores.map((s) => s.slug.toLowerCase()))
  const takenDomains = new Set(
    allStores.map((s) => s.primary_domain.toLowerCase())
  )
  const takenChannels = new Set(
    allStores
      .map((s) => s.sales_channel_id)
      .filter((id): id is string => Boolean(id))
  )

  if (!matched) {
    // Avoid auto-spawning a broken tenant if only a placeholder seeded store exists alongside seeded stores
    if (isIncomingPlaceholder && allStores.length > 0) {
      return { action: "skipped" }
    }

    // Never auto-provision a duplicate store name
    if (findDuplicateStoreName(normalizedIncomingName, allStores)) {
      return { action: "skipped" }
    }

    const desiredSlug = deriveUniqueStoreSlug(normalizedIncomingName, takenSlugs)
    const primaryDomain = `${desiredSlug}.myshop.local`
    const channelId =
      medusaStore.default_sales_channel_id &&
      !takenChannels.has(medusaStore.default_sales_channel_id)
        ? medusaStore.default_sales_channel_id
        : undefined

    const { result } = await provisionMyshopStoreWorkflow(container).run({
      input: {
        name: normalizedIncomingName.slice(0, 40),
        slug: desiredSlug,
        primary_domain: primaryDomain,
        medusa_store_id: medusaStore.id,
        sales_channel_id: channelId,
        theme_id: "obsidian-noir",
        theme_version: "1.0.0",
      },
    })

    await invalidateStoreCaches(result.store.id)
    return { action: "created", store_id: result.store.id }
  }

  const patch: Record<string, unknown> = {
    id: matched.id,
  }
  let changed = false

  if (matched.medusa_store_id !== medusaStore.id) {
    patch.medusa_store_id = medusaStore.id
    changed = true
  }

  const currentNameNormalized = matched.name.trim().toLowerCase()
  const wasPlaceholderName = PLACEHOLDER_STORE_NAMES.has(currentNameNormalized)

  if (
    normalizedIncomingName &&
    normalizedIncomingName !== matched.name &&
    !isIncomingPlaceholder &&
    !findDuplicateStoreName(normalizedIncomingName, allStores, matched.id)
  ) {
    patch.name = normalizedIncomingName.slice(0, 40)
    changed = true

    // When onboarding renames the placeholder store ("Flagship Store" / "MyStore"),
    // derive the canonical route slug directly from the merchant's chosen store name.
    if (wasPlaceholderName || matched.slug === "flagship-store") {
      const otherSlugs = new Set(
        Array.from(takenSlugs).filter((s) => s !== matched!.slug)
      )
      const nextSlug = deriveUniqueStoreSlug(normalizedIncomingName, otherSlugs)
      const slugCheck = validateStoreSlug(nextSlug)
      if (slugCheck.valid && slugCheck.normalized !== matched.slug) {
        patch.slug = slugCheck.normalized
        const nextDomain = `${slugCheck.normalized}.myshop.local`
        if (!takenDomains.has(nextDomain)) {
          patch.primary_domain = nextDomain
        }
      }
    }
  }

  if (!matched.sales_channel_id) {
    const channelId = await ensureDedicatedSalesChannelForStore(
      container,
      matched,
      takenChannels,
      medusaStore.default_sales_channel_id
    )
    patch.sales_channel_id = channelId
    changed = true
  }

  if (changed) {
    const updated = await myshopService.updateMyshopStores(patch as { id: string })
    if (typeof patch.primary_domain === "string") {
      const domains = await myshopService.listStoreDomains({
        store_id: matched.id,
        is_primary: true,
      })
      if (domains[0]) {
        await myshopService.updateStoreDomains({
          id: domains[0].id,
          hostname: patch.primary_domain,
        })
      }
    }
    if (typeof patch.name === "string") {
      await syncThemeBrandName(myshopService, matched.id, patch.name)
    }
    await invalidateStoreCaches(updated.id)
    return { action: "updated", store_id: updated.id }
  }

  return { action: "skipped", store_id: matched.id }
}

export async function syncAllStoresWithMedusa(container: MedusaContainer): Promise<{
  synced_count: number
  created_count: number
  updated_count: number
  channel_repaired_count: number
}> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const { data: medusaStores } = await query.graph({
    entity: "store",
    fields: ["id", "name", "default_sales_channel_id"],
  })

  let createdCount = 0
  let updatedCount = 0
  let channelRepairedCount = 0

  for (const ms of (medusaStores ?? []) as MedusaStoreRecord[]) {
    const res = await syncMedusaStoreRecord(container, ms)
    if (res.action === "created") createdCount += 1
    if (res.action === "updated") updatedCount += 1
  }

  // Give every MyShop store a channel that is truly its own (dedicated,
  // linked, readable by publishable keys). Oldest stores first so a shared
  // channel stays with the store that had it first.
  const allAfter = await myshopService.listMyshopStores(
    {},
    { take: 1000, order: { created_at: "ASC" } }
  )
  for (const store of allAfter) {
    try {
      const result = await repairStoreSalesChannel(container, store.id)
      if (result.actions.length) channelRepairedCount += 1
    } catch {
      // One broken store must not stop the others from being repaired.
    }
  }

  // Customers who ordered before store isolation existed get their store.
  try {
    await backfillCustomerStoreLinks(container)
  } catch (error) {
    // Non-fatal: they become visible once linked on their next order.
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[myshop] customer store backfill failed: ${(error as Error)?.message ?? error}`)
  }

  await invalidateStoreCaches()

  return {
    synced_count: allAfter.length,
    created_count: createdCount,
    updated_count: updatedCount,
    channel_repaired_count: channelRepairedCount,
  }
}

export async function pushNameToMedusaStore(
  container: MedusaContainer,
  medusaStoreId: string,
  name: string
): Promise<void> {
  try {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: medusaStoreId },
        update: { name },
      },
    })
  } catch {
    // Non-fatal if linked Medusa store record does not exist
  }
}
