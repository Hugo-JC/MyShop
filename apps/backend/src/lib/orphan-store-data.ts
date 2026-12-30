type Meta = Record<string, unknown> | null | undefined
type Row = { id?: string | null; metadata?: Meta }
type ProductRow = Row & { sales_channels?: Array<{ id?: string | null } | null> | null }
type TaxonomyRow = Row & { products?: Array<{ id?: string | null } | null> | null }

export type OrphanCleanupInput = {
  storeIds: string[]
  storeChannelIds: string[]
  products: ProductRow[]
  tags: TaxonomyRow[]
  types: TaxonomyRow[]
  collections: TaxonomyRow[]
  categories: TaxonomyRow[]
  inventoryItems: Array<{ id?: string | null }>
  inventoryLinks: Array<{ variant_id?: string | null; inventory_item_id?: string | null }>
}

export type OrphanCleanupPlan = {
  product_ids: string[]
  tag_ids: string[]
  type_ids: string[]
  collection_ids: string[]
  category_ids: string[]
  inventory_item_ids: string[]
}

function stamp(meta: Meta): string {
  const v = meta && typeof meta.myshop_store_id === "string" ? meta.myshop_store_id.trim() : ""
  return v
}

/**
 * Picks catalog rows that belong to no existing store. Rows of a live store and
 * unstamped products are always kept.
 */
export function planOrphanStoreDataCleanup(input: OrphanCleanupInput): OrphanCleanupPlan {
  const stores = new Set(input.storeIds)
  const channels = new Set(input.storeChannelIds)

  const productIds = new Set<string>()
  for (const p of input.products) {
    if (!p.id) continue
    const owner = stamp(p.metadata)
    const chans = (p.sales_channels ?? []).map((c) => c?.id).filter((id): id is string => Boolean(id))
    const inLiveChannel = chans.some((c) => channels.has(c))
    if (owner && !stores.has(owner) && !inLiveChannel) productIds.add(p.id)
    else if (!owner && chans.length > 0 && !inLiveChannel && chans.every((c) => !channels.has(c))) {
      // Sold only in channels of stores that no longer exist. Unstamped products
      // without any channel are left alone (seed/demo data).
      productIds.add(p.id)
    }
  }

  const pick = (rows: TaxonomyRow[]) => {
    const ids: string[] = []
    for (const r of rows) {
      if (!r.id) continue
      const owner = stamp(r.metadata)
      const live = (r.products ?? [])
        .map((p) => p?.id)
        .filter((id): id is string => Boolean(id) && !productIds.has(id as string))
      if (owner) {
        if (!stores.has(owner)) ids.push(r.id)
      } else if (live.length === 0) {
        ids.push(r.id)
      }
    }
    return ids
  }

  const linked = new Set(
    input.inventoryLinks.map((l) => l.inventory_item_id).filter((id): id is string => Boolean(id))
  )
  return {
    product_ids: Array.from(productIds),
    tag_ids: pick(input.tags),
    type_ids: pick(input.types),
    collection_ids: pick(input.collections),
    category_ids: pick(input.categories),
    inventory_item_ids: input.inventoryItems
      .map((i) => i.id)
      .filter((id): id is string => Boolean(id) && !linked.has(id as string)),
  }
}
