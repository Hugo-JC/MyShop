import crypto from "crypto"
import { getRequiredSecret } from "@lib/env"
import { invalidateProxyCaches } from "@lib/proxy-cache"
import { revalidatePath, revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"

function verifyBearerSecret(authHeader: string | null): boolean {
  const expected = getRequiredSecret("REVALIDATE_SECRET")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const provided = authHeader.slice("Bearer ".length).trim()
  const providedBuf = Buffer.from(provided)
  const expectedBuf = Buffer.from(expected)
  if (providedBuf.length !== expectedBuf.length) {
    return false
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf)
}

export async function POST(req: NextRequest) {
  if (!verifyBearerSecret(req.headers.get("authorization"))) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized revalidation request" },
      { status: 401 }
    )
  }

  let body: {
    storeSlug?: string
    salesChannelId?: string | null
    tags?: string[]
    purgeRegions?: boolean
    global?: boolean
    reason?: string
  } = {}

  try {
    body = (await req.json()) as typeof body
  } catch {
    body = {}
  }

  const storeSlug = body.storeSlug?.trim().toLowerCase()
  const salesChannelId = body.salesChannelId?.trim() || null
  const isScopedStoreRevalidation = Boolean(storeSlug || salesChannelId) && !body.global

  const proxyResult = invalidateProxyCaches({
    storeSlug: isScopedStoreRevalidation ? storeSlug : undefined,
    purgeRegions: Boolean(body.purgeRegions),
  })

  const tagsToRevalidate = new Set<string>(body.tags ?? [])

  if (storeSlug) {
    tagsToRevalidate.add(`theme:${storeSlug}`)
    tagsToRevalidate.add(`store:${storeSlug}`)
  }
  if (salesChannelId) {
    tagsToRevalidate.add(`products:${salesChannelId}`)
  }
  if (body.purgeRegions) {
    tagsToRevalidate.add("regions:shared")
  }

  // Only bust shared/global tags when explicitly requested or when no store scope is given.
  // A single store updating its products or theme must never nuke other stores' caches.
  if (!isScopedStoreRevalidation) {
    tagsToRevalidate.add("themes:shared")
    tagsToRevalidate.add("products:shared")
    tagsToRevalidate.add("collections:shared")
    tagsToRevalidate.add("categories:shared")
  }

  for (const tag of tagsToRevalidate) {
    revalidateTag(tag, { expire: 0 })
  }

  if (storeSlug) {
    revalidatePath(`/${storeSlug}`, "layout")
  } else if (!salesChannelId || body.global) {
    revalidatePath("/", "layout")
  }

  return NextResponse.json({
    ok: true,
    scoped: isScopedStoreRevalidation,
    reason: body.reason || "manual",
    revalidatedTags: Array.from(tagsToRevalidate),
    ...proxyResult,
  })
}
