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
