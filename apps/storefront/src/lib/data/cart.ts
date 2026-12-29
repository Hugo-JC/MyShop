"use server"

import { sdk } from "@lib/config"
import mystoreError from "@lib/util/mystore-error"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheTag,
  getCurrentTenantSlug,
  getCartId,
  removeCartId,
  setCartId,
} from "./cookies"
import { getRegion } from "./regions"
import { getLocale } from "./locale-actions"
import { resolveTenantTheme } from "./themes"
import { shouldUseMockMyStore } from "@lib/mock-mystore"
import {
  getConfiguredTenantSlugs,
  normalizeTenantSlug,
} from "@lib/tenant"

async function safeRevalidateTag(tagName: string) {
  const tag = await getCacheTag(tagName)
  if (tag) {
    revalidateTag(tag, { expire: 0 })
  }
}

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(
  cartId?: string,
  fields?: string,
  tenantSlug?: string
) {
  const id = cartId || (await getCartId())
  fields ??=
    "sales_channel_id, customer_id, *items, *region, *region.countries, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name"
  if (!fields.split(",").some((field) => field.trim() === "sales_channel_id")) {
    fields = `${fields},sales_channel_id`
  }

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cart = await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      cache: "no-store",
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)

  if (!cart) {
    return null
  }

  const tenantTheme = await resolveTenantTheme(
    tenantSlug ? { tenant: tenantSlug } : undefined
  )
  const salesChannelId = tenantTheme.store.sales_channel_id
  if (!salesChannelId) {
    return shouldUseMockMyStore() ? cart : null
  }

  return cart.sales_channel_id === salesChannelId ? cart : null
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  const tenantTheme = await resolveTenantTheme()
  const salesChannelId = tenantTheme.store.sales_channel_id
  if (!salesChannelId && !shouldUseMockMyStore()) {
    throw new Error(
      `Tenant '${tenantTheme.store.slug}' has no sales channel configured`
    )
  }

  let cart = await retrieveCart(undefined, "id,region_id,sales_channel_id")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (cart && salesChannelId && cart.sales_channel_id !== salesChannelId) {
    await removeCartId()
    cart = null
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      {
        region_id: region.id,
        locale: locale || undefined,
        ...(salesChannelId ? { sales_channel_id: salesChannelId } : {}),
      },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    await safeRevalidateTag("carts")
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    await safeRevalidateTag("carts")
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      await safeRevalidateTag("carts")
      await safeRevalidateTag("fulfillment")

      return cart
    })
    .catch(mystoreError)
}

export async function addToCart({
  variantId,
  quantity,
  countryCode,
}: {
  variantId: string
  quantity: number
  countryCode: string
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("Error retrieving or creating cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const fields =
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name"

  const tryCreateLineItem = async (targetCartId: string) =>
    sdk.store.cart
      .createLineItem(
        targetCartId,
        {
          variant_id: variantId,
          quantity,
        },
        { fields },
        headers
      )
      .then(async (res) => {
        await safeRevalidateTag("carts")
        await safeRevalidateTag("fulfillment")
        return res
      })

  let updatedCart: HttpTypes.StoreCart
  try {
    const res = await tryCreateLineItem(cart.id)
    updatedCart = res.cart
  } catch (err) {
    const fetchErr = err as { status?: number; message?: string }
    const msg = fetchErr?.message || String(err)
    const isStaleCart =
      fetchErr?.status === 404 ||
      fetchErr?.status === 403 ||
      /cart.*not found|completed|another store|sales channel/i.test(msg)
    if (!isStaleCart) {
      return mystoreError(err)
    }
    await removeCartId().catch(() => {})
    const freshCart = await getOrSetCart(countryCode)
    const retryRes = await tryCreateLineItem(freshCart.id).catch(mystoreError)
    updatedCart = retryRes.cart
  }

  return updatedCart
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const { cart: updatedCart } = await sdk.store.cart
    .updateLineItem(cartId, lineId, { quantity }, {}, headers)
    .then(async (res) => {
      await safeRevalidateTag("carts")
      await safeRevalidateTag("fulfillment")
      return res
    })
    .catch(mystoreError)

  return updatedCart
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const res = await sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async (resp) => {
      await safeRevalidateTag("carts")
      await safeRevalidateTag("fulfillment")
      return resp
    })
    .catch(mystoreError)

  return (res as { parent?: HttpTypes.StoreCart } | undefined)?.parent
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers)
    .then(async () => {
      await safeRevalidateTag("carts")
    })
    .catch(mystoreError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async (resp) => {
      await safeRevalidateTag("carts")
      return resp
    })
    .catch(mystoreError)
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, {}, headers)
    .then(async () => {
      await safeRevalidateTag("carts")
      await safeRevalidateTag("fulfillment")
    })
    .catch(mystoreError)
}

export async function applyGiftCard(_code: string) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, { gift_cards: [{ code }] }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function removeDiscount(_code: string) {
  // const cartId = getCartId()
  // if (!cartId) return "No cartId cookie found"
  // try {
  //   await deleteDiscount(cartId, code)
  //   revalidateTag("cart")
  // } catch (error: any) {
  //   throw error
  // }
}

export async function removeGiftCard(
  _codeToRemove: string,
  _giftCards: unknown[]
  // giftCards: GiftCard[]
) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, {
  //       gift_cards: [...giftCards]
  //         .filter((gc) => gc.code !== codeToRemove)
  //         .map((gc) => ({ code: gc.code })),
  //     }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code") as string
  try {
    await applyPromotions([code])
  } catch (e: unknown) {
    return e instanceof Error ? e.message : "Failed to apply promotion"
  }
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const data: Record<string, unknown> = {
      shipping_address: {
        first_name: formData.get("shipping_address.first_name"),
        last_name: formData.get("shipping_address.last_name"),
        address_1: formData.get("shipping_address.address_1"),
        address_2: "",
        company: formData.get("shipping_address.company"),
        postal_code: formData.get("shipping_address.postal_code"),
        city: formData.get("shipping_address.city"),
        country_code: formData.get("shipping_address.country_code"),
        province: formData.get("shipping_address.province"),
        phone: formData.get("shipping_address.phone"),
      },
      email: formData.get("email"),
    }

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") data.billing_address = data.shipping_address

    if (sameAsBilling !== "on")
      data.billing_address = {
        first_name: formData.get("billing_address.first_name"),
        last_name: formData.get("billing_address.last_name"),
        address_1: formData.get("billing_address.address_1"),
        address_2: "",
        company: formData.get("billing_address.company"),
        postal_code: formData.get("billing_address.postal_code"),
        city: formData.get("billing_address.city"),
        country_code: formData.get("billing_address.country_code"),
        province: formData.get("billing_address.province"),
        phone: formData.get("billing_address.phone"),
      }
    await updateCart(data as Parameters<typeof updateCart>[0])
  } catch (e: unknown) {
    return e instanceof Error ? e.message : "Failed to update addresses"
  }

  const rawCountry = String(
    formData.get("shipping_address.country_code") || ""
  )
    .trim()
    .toLowerCase()
  const safeCountry = /^[a-z]{2}$/.test(rawCountry) ? rawCountry : "ao"

  redirect(`/${await getCurrentTenantSlug()}/${safeCountry}/checkout?step=delivery`)
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string, tenantSlug?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const activeTenantSlug =
    tenantSlug === undefined ? await getCurrentTenantSlug() : tenantSlug
  const normalizedTenantSlug = normalizeTenantSlug(activeTenantSlug)
  if (
    !normalizedTenantSlug ||
    !getConfiguredTenantSlugs().includes(normalizedTenantSlug)
  ) {
    throw new Error("Cannot place an order for an unconfigured tenant")
  }

  const cart = await retrieveCart(
    id,
    "id,sales_channel_id",
    normalizedTenantSlug
  )
  if (!cart) {
    throw new Error("Cart does not belong to the active tenant")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      await safeRevalidateTag("carts")
      return cartRes
    })
    .catch(mystoreError)

  if (cartRes?.type === "order") {
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    await safeRevalidateTag("orders")

    await removeCartId(normalizedTenantSlug)
    redirect(
      `/${normalizedTenantSlug}/${countryCode}/order/${cartRes.order.id}/confirmed`
    )
  }

  return cartRes.cart
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    await safeRevalidateTag("carts")
  }

  await safeRevalidateTag("regions")
  await safeRevalidateTag("products")

  const tenantSlug = await getCurrentTenantSlug()
  redirect(`/${tenantSlug}/${countryCode}${currentPath}`)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  if (!cartId) {
    return { shipping_options: [] }
  }
  const headers = {
    ...(await getAuthHeaders()),
  }

  try {
    const res = await sdk.client.fetch<{
      shipping_options: HttpTypes.StoreCartShippingOption[]
    }>("/store/shipping-options", {
      query: { cart_id: cartId },
      headers,
      cache: "no-store",
    })
    return { shipping_options: res?.shipping_options ?? [] }
  } catch {
    return { shipping_options: [] }
  }
}
