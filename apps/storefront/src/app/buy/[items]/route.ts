import {
  activateCart,
  createCartWithItems,
  findMissingVariantIds,
  MAX_LINE_ITEM_QUANTITY,
  resolveRegion,
} from "@lib/util/server-cart"
import { getRequestOrigin } from "@lib/util/site"
import { resolveTenantTheme } from "@lib/data/themes"
import { DEFAULT_TENANT_SLUG, normalizeTenantSlug } from "@lib/tenant"
import { NextResponse } from "next/server"

const ITEM_PATTERN = /^([A-Za-z0-9._-]+|~[A-Za-z0-9_-]+):([1-9][0-9]*)$/
const DECODED_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/
const MAX_PERMALINK_ITEMS = 50
const NO_STORE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }

const decodeItemId = (token: string): string | null => {
  if (!token.startsWith("~")) {
    return DECODED_ID_PATTERN.test(token) ? token : null
  }
  try {
    const decoded = Buffer.from(token.slice(1), "base64url").toString("utf8")
    return DECODED_ID_PATTERN.test(decoded) ? decoded : null
  } catch {
    return null
  }
}

const parseItems = (raw: string) => {
  let decodedRaw: string
  try {
    decodedRaw = decodeURIComponent(raw)
  } catch {
    return null
  }
  const pairs = decodedRaw.split(",")
  if (!pairs.length || pairs.length > MAX_PERMALINK_ITEMS) {
    return null
  }
  const items: { variant_id: string; quantity: number }[] = []
  for (const pair of pairs) {
    const match = pair.match(ITEM_PATTERN)
    if (!match) {
      return null
    }
    const quantity = Number(match[2])
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_LINE_ITEM_QUANTITY) {
      return null
    }
    const variantId = decodeItemId(match[1])
    if (!variantId) {
      return null
    }
    items.push({ variant_id: variantId, quantity })
  }
  return items.length ? items : null
}

const textResponse = (body: string, status: number) =>
  new NextResponse(body, { status, headers: NO_STORE })

/** UCP cart permalink: /buy/{variant_id}:{quantity},... builds a cart and opens checkout. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ items: string }> }
) {
  const items = parseItems((await params).items)
  if (!items) {
    return textResponse("Malformed permalink. Use /buy/{variant_id}:{quantity},...", 400)
  }

  let country: string | null = null
  try {
    country = new URL(request.url).searchParams.get("context/address_country")
  } catch {
    country = null
  }
  const resolved = await resolveRegion(country ?? undefined)
  if (!resolved) {
    return textResponse("This store does not ship to the requested country", 400)
  }

  const requestedTenant = normalizeTenantSlug(request.headers.get("x-mystore-tenant"))
  const tenantTheme = await resolveTenantTheme({
    tenant: requestedTenant || DEFAULT_TENANT_SLUG,
  })
  const salesChannelId = tenantTheme.store.sales_channel_id
  if (!salesChannelId) {
    return textResponse("Store sales channel is not configured", 503)
  }

  const missing = await findMissingVariantIds(
    items.map((item) => item.variant_id),
    salesChannelId
  )
  if (missing.length) {
    return textResponse(`Unknown items: ${missing.join(", ")}`, 404)
  }

  let cartId: string
  try {
    cartId = await createCartWithItems(
      resolved.region.id,
      items,
      salesChannelId
    )
  } catch {
    return textResponse("One or more items in this link can't be purchased", 400)
  }

  await activateCart(cartId)

  return NextResponse.redirect(
    `${getRequestOrigin(request)}/${tenantTheme.store.slug}/${resolved.countryCode}/checkout`,
    { status: 303, headers: NO_STORE }
  )
}
