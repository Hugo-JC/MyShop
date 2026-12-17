import { getBackendEnv } from "./env"

export type StorefrontRevalidatePayload = {
  storeSlug?: string
  storeId?: string
  salesChannelId?: string | null
  themeId?: string
  revision?: number
  reason: string
  tags?: string[]
  purgeRegions?: boolean
}

export async function notifyStorefrontRevalidate(
  payload: StorefrontRevalidatePayload
): Promise<{ ok: boolean; status?: number }> {
  const env = getBackendEnv()
  const storefrontUrl = env.STOREFRONT_URL?.replace(/\/+$/, "")
  if (!storefrontUrl) {
    return { ok: false }
  }

  const tags = new Set<string>(payload.tags ?? [])
  if (payload.storeSlug) {
    const cleanSlug = payload.storeSlug.trim().toLowerCase()
    tags.add(`theme:${cleanSlug}`)
    tags.add(`store:${cleanSlug}`)
  }
  if (payload.salesChannelId) {
    tags.add(`products:${payload.salesChannelId}`)
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 2500)

  try {
    const res = await fetch(`${storefrontUrl}/api/revalidate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.REVALIDATE_SECRET}`,
      },
      body: JSON.stringify({
        ...payload,
        tags: Array.from(tags),
      }),
      signal: controller.signal,
    })
    return { ok: res.ok, status: res.status }
  } catch {
    return { ok: false }
  } finally {
    clearTimeout(timeout)
  }
}
