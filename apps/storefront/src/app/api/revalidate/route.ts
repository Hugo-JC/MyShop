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

  let rawBody: unknown = {}
  try {
    rawBody = await req.json()
  } catch {
    rawBody = {}
  }

  const body =
    rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)
      ? (rawBody as {
          storeSlug?: unknown
          salesChannelId?: unknown
          tags?: unknown
          purgeRegions?: unknown
          global?: unknown
          reason?: unknown
        })
      : {}

  const storeSlug =
    typeof body.storeSlug === "string"
      ? body.storeSlug.trim().toLowerCase().slice(0, 100)
      : ""
  const salesChannelId =
    typeof body.salesChannelId === "string"
      ? body.salesChannelId.trim().slice(0, 128) || null
      : null
  const reason =
    typeof body.reason === "string" ? body.reason.trim().slice(0, 100) : ""
  const isGlobal = body.global === true
  const purgeRegions = body.purgeRegions === true
  const isScopedStoreRevalidation = Boolean(storeSlug || salesChannelId) && !isGlobal

  const proxyResult = invalidateProxyCaches({
    storeSlug: isScopedStoreRevalidation ? storeSlug : undefined,
    purgeRegions,
  })

  const rawTags = Array.isArray(body.tags) ? body.tags.slice(0, 50) : []
  const tagsToRevalidate = new Set<string>(
    rawTags
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim())
      .filter((t) => t.length > 0 && t.length <= 128)
  )

  if (storeSlug) {
    tagsToRevalidate.add(`theme:${storeSlug}`)
    tagsToRevalidate.add(`store:${storeSlug}`)
  }
  if (salesChannelId) {
    tagsToRevalidate.add(`products:${salesChannelId}`)
  }
  if (purgeRegions) {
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

  if (storeSlug && /^[a-z0-9-]+$/.test(storeSlug)) {
    revalidatePath(`/${storeSlug}`, "layout")
  } else if (!salesChannelId || isGlobal) {
    revalidatePath("/", "layout")
  }

  return NextResponse.json({
    ok: true,
    scoped: isScopedStoreRevalidation,
    reason: reason || "manual",
    revalidatedTags: Array.from(tagsToRevalidate),
    ...proxyResult,
  })
}
