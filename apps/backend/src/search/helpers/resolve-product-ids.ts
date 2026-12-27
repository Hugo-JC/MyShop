import type {
  RemoteQueryFunction,
  SearchTypes,
} from "@medusajs/framework/types";

const RESOLVE_BATCH_SIZE = 200;

// Core emits either a single `{ id }` or a batch of them.
function payloadIds(data: unknown): string[] {
  return (Array.isArray(data) ? data : [data])
    .map((entry) => (entry as { id?: string } | undefined)?.id)
    .filter((id): id is string => Boolean(id));
}

/**
 * The products behind rows of another entity, read through `query.graph`.
 * Deleted rows are soft-deleted, so they're still readable with `withDeleted`,
 * which is how a deleted variant or category still leads back to its products.
 */
function deduplicateIds(ids: string[]): string[] {
  return Array.from(new Set(ids.filter(Boolean)))
}

async function relatedProductIds(
  query: RemoteQueryFunction,
  entity: string,
  fields: string[],
  ids: string[],
  pick: (row: Record<string, any>) => (string | null | undefined)[],
  withDeleted: boolean
): Promise<string[]> {
  const uniqueIds = deduplicateIds(ids)
  const collected: string[] = []

  for (let i = 0; i < uniqueIds.length; i += RESOLVE_BATCH_SIZE) {
    const batch = uniqueIds.slice(i, i + RESOLVE_BATCH_SIZE)
    let data: unknown[] = []
    try {
      ;({ data } = await query.graph({
        entity,
        fields,
        filters: { id: batch },
        withDeleted,
      }))
    } catch {
      // The entity is gone for good; nothing left to re-index through it.
      continue
    }

    // A row can be missing (hard-deleted, or removed with its product), so
    // `data` may hold empty slots; skip them instead of crashing the event.
    for (const row of (Array.isArray(data) ? data : []) as (Record<string, any> | null | undefined)[]) {
      if (!row || typeof row !== "object") continue
      let picked: (string | null | undefined)[] = []
      try {
        picked = pick(row) ?? []
      } catch {
        picked = []
      }
      for (const productId of picked) {
        if (productId) {
          collected.push(productId)
        }
      }
    }
  }

  return deduplicateIds(collected)
}

/**
 * Deleting a sales channel removes its product links, so the products can no
 * longer be found through `query.graph`. The index still holds the channel on
 * each document, which is what's searched here.
 */
async function productIdsInSalesChannels(
  query: RemoteQueryFunction,
  salesChannelIds: string[]
): Promise<string[]> {
  const ids: string[] = []
  let skip = 0

  while (true) {
    const { search_result: result } = await query.search({
      entity: "product",
      fields: ["id"],
      filters: { sales_channel_ids: salesChannelIds },
      pagination: { skip, take: RESOLVE_BATCH_SIZE },
    })

    ids.push(...result.hits.map((hit) => hit.id))

    if (result.hits.length < RESOLVE_BATCH_SIZE) {
      return deduplicateIds(ids)
    }

    skip += RESOLVE_BATCH_SIZE
  }
}

/**
 * The products an event affects. A product event carries them directly; an
 * event about a variant, option, tag, category or sales channel is mapped to
 * the products behind it.
 */
export async function resolveProductIds(
  event: { name: string; data: unknown },
  { container: { query } }: SearchTypes.SearchIngestionContext
): Promise<string[]> {
  const ids = deduplicateIds(payloadIds(event.data))

  if (!ids.length) {
    return []
  }

  const [entity] = event.name.split(".")
  const deleted = event.name.endsWith(".deleted")

  switch (entity) {
    case "product":
      return ids
    case "product-variant":
      return relatedProductIds(
        query,
        "product_variant",
        ["product_id"],
        ids,
        (row) => [row.product_id],
        deleted
      )
    case "product-option":
      return relatedProductIds(
        query,
        "product_option",
        ["product_id"],
        ids,
        (row) => [row.product_id],
        deleted
      )
    case "product-option-value":
      return relatedProductIds(
        query,
        "product_option_value",
        ["option.product_id"],
        ids,
        (row) => [row.option?.product_id],
        deleted
      )
    case "product-tag":
      return relatedProductIds(
        query,
        "product_tag",
        ["products.id"],
        ids,
        (row) => (row.products ?? []).map((product: any) => product?.id),
        deleted
      )
    case "product-category":
      return relatedProductIds(
        query,
        "product_category",
        ["products.id"],
        ids,
        (row) => (row.products ?? []).map((product: any) => product?.id),
        deleted
      )
    case "sales-channel":
      return productIdsInSalesChannels(query, ids)
    default:
      return []
  }
}
