export type SalesChannelIdentity = {
  id: string
  name?: string | null
  description?: string | null
}

export const DEDICATED_SALES_CHANNEL_DESCRIPTION_PREFIX =
  "Dedicated sales channel for MyShop tenant "

export function isDedicatedSalesChannelForStore(
  channel: SalesChannelIdentity | null | undefined,
  store: { name: string; slug: string }
): boolean {
  if (!channel) return false

  const description = (channel.description ?? "").trim().toLowerCase()
  const expectedDescription =
    `${DEDICATED_SALES_CHANNEL_DESCRIPTION_PREFIX}${store.slug}`.toLowerCase()
  if (description === expectedDescription) {
    return true
  }

  const expectedName = `${store.name} (${store.slug})`.trim().toLowerCase()
  return (channel.name ?? "").trim().toLowerCase() === expectedName
}

export type DeletableProductLike = {
  id?: string | null
  metadata?: Record<string, unknown> | null
  sales_channels?: Array<{ id?: string | null } | null> | null
}

/**
 * Selects products that belong strictly to the store being deleted, so deleting
 * a store removes its own products/SKUs without touching any other store.
 */
export function selectExclusiveStoreProductIds(
  products: DeletableProductLike[],
  storeId: string,
  salesChannelId?: string | null
): string[] {
  const result = new Set<string>()
  if (!storeId) return []

  for (const product of products) {
    const id = product?.id
    if (!id) continue

    const metaStoreId =
      product.metadata && typeof product.metadata.myshop_store_id === "string"
        ? product.metadata.myshop_store_id.trim()
        : ""
    if (metaStoreId && metaStoreId !== storeId) {
      continue
    }

    const channelIds = (product.sales_channels ?? [])
      .map((c) => c?.id)
      .filter((cid): cid is string => Boolean(cid))

    const hasForeignChannel = salesChannelId
      ? channelIds.some((cid) => cid !== salesChannelId)
      : channelIds.length > 0

    if (hasForeignChannel) {
      continue
    }

    if (metaStoreId === storeId) {
      result.add(id)
      continue
    }

    if (
      salesChannelId &&
      channelIds.length > 0 &&
      channelIds.every((cid) => cid === salesChannelId)
    ) {
      result.add(id)
    }
  }

  return Array.from(result)
}

export type DeletableTaxonomyLike = {
  id?: string | null
  metadata?: Record<string, unknown> | null
  products?: Array<{ id?: string | null } | null> | null
}

/**
 * Selects tags, types, collections, or categories that belong exclusively to
 * the store being deleted (either stamped with `metadata.myshop_store_id` or
 * linked exclusively to that store's deleted products).
 */
export function selectExclusiveStoreTaxonomyIds(
  records: DeletableTaxonomyLike[],
  storeId: string,
  exclusiveProductIds: Set<string>
): string[] {
  const result = new Set<string>()
  if (!storeId) return []

  for (const record of records) {
    const id = record?.id
    if (!id) continue

    const metaStoreId =
      record.metadata && typeof record.metadata.myshop_store_id === "string"
        ? record.metadata.myshop_store_id.trim()
        : ""

    if (metaStoreId) {
      if (metaStoreId === storeId) {
        result.add(id)
      }
      continue
    }

    const productIds = (record.products ?? [])
      .map((p) => p?.id)
      .filter((pid): pid is string => Boolean(pid))

    if (
      productIds.length > 0 &&
      productIds.every((pid) => exclusiveProductIds.has(pid))
    ) {
      result.add(id)
    }
  }

  return Array.from(result)
}

