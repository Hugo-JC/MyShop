import crypto from "crypto"
import { invalidateProxyCaches } from "@lib/proxy-cache"
import { revalidatePath, revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"

function verifyBearerSecret(authHeader: string | null): boolean {
  const expected =
    process.env.REVALIDATE_SECRET?.trim() ||
    "mystore-dev-revalidate-secret-change-me"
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
    reason?: string
  } = {}

  try {
    body = (await req.json()) as typeof body
  } catch {
    body = {}
  }

  const storeSlug = body.storeSlug?.trim().toLowerCase()
  const proxyResult = invalidateProxyCaches({
    storeSlug,
    purgeRegions: Boolean(body.purgeRegions),
  })

  const tagsToRevalidate = new Set<string>([
    "themes:shared",
    ...(body.tags ?? []),
  ])

  if (storeSlug) {
    tagsToRevalidate.add(`theme:${storeSlug}`)
    tagsToRevalidate.add(`store:${storeSlug}`)
  }
  if (body.salesChannelId) {
    tagsToRevalidate.add(`products:${body.salesChannelId}`)
  }
  tagsToRevalidate.add("products:shared")
  tagsToRevalidate.add("collections:shared")
  tagsToRevalidate.add("categories:shared")
  if (body.purgeRegions) {
    tagsToRevalidate.add("regions:shared")
  }

  for (const tag of tagsToRevalidate) {
    revalidateTag(tag, { expire: 0 })
  }

  revalidatePath("/", "layout")
  if (storeSlug) {
    revalidatePath(`/${storeSlug}`, "layout")
  }

  return NextResponse.json({
    ok: true,
    reason: body.reason || "manual",
    revalidatedTags: Array.from(tagsToRevalidate),
    ...proxyResult,
  })
}
