import { CircuitBreaker, fetchWithTimeout } from "./circuit-breaker"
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
  global?: boolean
}

const revalidateBreaker = new CircuitBreaker({
  name: "storefront-revalidate",
  failureThreshold: 3,
  cooldownMs: 20_000,
})

export function getStorefrontRevalidateBreakerSnapshot() {
  return revalidateBreaker.getSnapshot()
}

export async function notifyStorefrontRevalidate(
  payload: StorefrontRevalidatePayload
): Promise<{ ok: boolean; status?: number; skipped?: boolean }> {
  const env = getBackendEnv()
  const storefrontUrl = env.STOREFRONT_URL?.replace(/\/+$/, "")
  if (!storefrontUrl) {
    return { ok: false, skipped: true }
  }

  if (!revalidateBreaker.canAttempt()) {
    return { ok: false, skipped: true }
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

  try {
    const res = await fetchWithTimeout(
      `${storefrontUrl}/api/revalidate`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.REVALIDATE_SECRET}`,
        },
        body: JSON.stringify({
          ...payload,
          tags: Array.from(tags),
        }),
      },
      2500
    )

    if (res.ok) {
      revalidateBreaker.recordSuccess()
      return { ok: true, status: res.status }
    }

    if (res.status >= 500) {
      revalidateBreaker.recordFailure()
    }
    return { ok: false, status: res.status }
  } catch {
    revalidateBreaker.recordFailure()
    return { ok: false }
  }
}
