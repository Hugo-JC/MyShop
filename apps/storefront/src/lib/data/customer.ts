"use server"

import { sdk } from "@lib/config"
import mystoreError from "@lib/util/mystore-error"
import { HttpTypes } from "@medusajs/types"
import { FetchError } from "@medusajs/js-sdk"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheTag,
  getCartId,
  getCurrentTenantSlug,
  getPendingCustomer,
  getWishlistGuestCookie,
  removeAuthToken,
  removeCartId,
  removePendingCustomer,
  removeWishlistGuestCookie,
  setAuthToken,
  setPendingCustomer,
} from "./cookies"

async function safeRevalidateTag(tagName: string) {
  const tag = await getCacheTag(tagName)
  if (tag) {
    revalidateTag(tag, { expire: 0 })
  }
}

export type CustomerAuthState =
  | { state: "error"; error: string }
  | { state: "verification_required"; email: string }
  | { state: "success" }
  | null

// Requests a verification email for the given customer. The request must be
// authenticated with a token tied to the auth identity (the token returned by
// register or by a login that requires verification).
async function requestVerificationEmail(email: string, token: string) {
  await sdk.auth.verification.request(
    {
      entity_id: email,
      entity_type: "email",
    },
    {
      authorization: `Bearer ${token}`,
    }
  )
}

export const retrieveCustomer =
  async (): Promise<HttpTypes.StoreCustomer | null> => {
    const authHeaders = await getAuthHeaders()

    if (!("authorization" in authHeaders)) return null

    const headers = {
      ...authHeaders,
    }

    return await sdk.client
      .fetch<{ customer: HttpTypes.StoreCustomer }>(`/store/customers/me`, {
        method: "GET",
        query: {
          fields: "*orders",
        },
        headers,
        cache: "no-store",
      })
      .then(({ customer }) => customer)
      .catch(() => null)
  }

export const updateCustomer = async (body: HttpTypes.StoreUpdateCustomer) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const updateRes = await sdk.store.customer
    .update(body, {}, headers)
    .then(({ customer }) => customer)
    .catch(mystoreError)

  await safeRevalidateTag("customers")

  return updateRes
}

export async function signup(
  _currentState: unknown,
  formData: FormData
): Promise<CustomerAuthState> {
  const password = formData.get("password") as string
  const customerForm = {
    email: formData.get("email") as string,
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    phone: formData.get("phone") as string,
  }

  try {
    await sdk.auth.register("customer", "emailpass", {
      email: customerForm.email,
      password,
    })
  } catch (error) {
    const fetchError = error as FetchError & { status?: number }
    const message = fetchError?.message || String(error)
    // An existing identity (for example, an admin user with the same email) is
    // expected and handled: the customer can still log in to link a customer
    // record. Check status code & message so HTTP/2 (empty statusText) works too.
    const alreadyExists =
      fetchError?.status === 401 ||
      fetchError?.status === 409 ||
      fetchError?.status === 422 ||
      /already exists/i.test(message)
    if (!alreadyExists) {
      return {
        state: "error",
        error: "Não foi possível criar a conta. Verifique os dados e tente novamente.",
      }
    }
  }

  // Persist the extra signup fields. The customer record is created during
  // login, which is deferred until after email verification when the backend
  // requires it.
  await setPendingCustomer(customerForm)

  // Continue by logging in. The login response tells us whether the backend
  // requires email verification — we don't need a storefront-side flag.
  return completeLogin(customerForm.email, password)
}

export async function login(
  _currentState: unknown,
  formData: FormData
): Promise<CustomerAuthState> {
  const email = formData.get("email") as string
  const password = formData.get("password") as string

  return completeLogin(email, password)
}

// Logs the customer in and reconciles the customer record. The behavior is
// driven entirely by the backend's login response, so it works whether or not
// email verification is enabled.
async function completeLogin(
  email: string,
  password: string
): Promise<CustomerAuthState> {
  let result: Awaited<ReturnType<typeof sdk.auth.login>>

  try {
    result = await sdk.auth.login("customer", "emailpass", { email, password })
  } catch (error) {
    const fetchError = error as FetchError & { status?: number }
    const rawMsg = fetchError?.message || String(error)
    if (
      fetchError?.status === 401 ||
      /invalid email or password/i.test(rawMsg)
    ) {
      return {
        state: "error",
        error:
          "Email ou palavra-passe inválidos. Se este email também for do painel Admin, utilize a mesma palavra-passe do Admin.",
      }
    }
    return {
      state: "error",
      error: "Não foi possível iniciar sessão agora. Tente novamente.",
    }
  }

  // A `location` is returned by third-party auth providers, which this flow
  // doesn't support.
  if (typeof result === "object" && "location" in result) {
    return {
      state: "error",
      error: "This login method isn't supported by the storefront.",
    }
  }

  // The backend requires email verification and the customer hasn't verified
  // yet. Send the verification email and ask them to check their inbox.
  if (
    typeof result === "object" &&
    "verification_required" in result &&
    result.verification_required
  ) {
    try {
      await requestVerificationEmail(email, result.token)
    } catch {
      // Ignore: the customer can resend from the verification page.
    }
    return { state: "verification_required", email }
  }

  if (typeof result !== "string") {
    return {
      state: "error",
      error: "Authentication requires additional steps that aren't supported.",
    }
  }

  let token = result

  // The token may not be tied to a customer record yet — right after
  // registration, or after verifying a brand-new account. Ask the backend:
  // `/store/customers/me` rejects tokens without a registered actor, so a
  // failed retrieve means we still need to create the customer, then log in
  // again to obtain a customer-bound token.
  const customerCheck = await sdk.store.customer
    .retrieve({}, { authorization: `Bearer ${token}` })
    .then(() => ({ ok: true as const }))
    .catch((err: unknown) => {
      const fetchErr = err as { status?: number; message?: string }
      return {
        ok: false as const,
        status: fetchErr?.status,
        message: fetchErr?.message || String(err),
      }
    })

  if (!customerCheck.ok) {
    const pending = await getPendingCustomer()

    try {
      await sdk.store.customer.create(
        {
          email,
          first_name: pending?.first_name,
          last_name: pending?.last_name,
          phone: pending?.phone,
        },
        {},
        { authorization: `Bearer ${token}` }
      )
    } catch (error) {
      const fetchError = error as FetchError & { status?: number }
      const rawMsg = fetchError?.message || String(error)
      const isAlreadyCustomer =
        fetchError?.status === 422 || /already exists/i.test(rawMsg)
      if (!isAlreadyCustomer) {
        return {
          state: "error",
          error:
            "Não foi possível concluir o perfil de cliente para esta conta. Tente novamente.",
        }
      }
    }

    try {
      const refreshed = await sdk.auth.login("customer", "emailpass", {
        email,
        password,
      })
      if (
        typeof refreshed === "object" &&
        "verification_required" in refreshed &&
        refreshed.verification_required
      ) {
        await removePendingCustomer()
        return { state: "verification_required", email }
      }
      if (typeof refreshed !== "string") {
        return {
          state: "error",
          error: "A autenticação requer passos adicionais não suportados.",
        }
      }
      token = refreshed
    } catch {
      return {
        state: "error",
        error:
          "Perfil criado, mas não foi possível atualizar a sessão. Inicie sessão novamente.",
      }
    }

    await removePendingCustomer()
  }

  await setAuthToken(token)
  await safeRevalidateTag("customers")

  // Non-blocking: a stale or cross-tenant guest cart must NEVER block login
  // or make the user think authentication failed.
  try {
    await transferCart()
  } catch {
    // Handled gracefully inside transferCart; retry banner stays available if transient
  }

  try {
    const guestCookie = await getWishlistGuestCookie()
    const mergeHeaders: Record<string, string> = {
      authorization: `Bearer ${token}`,
      ...(guestCookie
        ? { cookie: `${guestCookie.name}=${guestCookie.value}` }
        : {}),
    }
    await sdk.client.fetch("/store/mystore/wishlist/merge", {
      method: "POST",
      headers: mergeHeaders,
    })
    await removeWishlistGuestCookie()
  } catch {
    // Non-blocking: guest wishlist merge can reconcile on next request
  }

  return { state: "success" }
}

// Confirms a customer's email using the token from the verification link.
//
// The confirm route doesn't require authentication, so this works even when the
// customer opens the link on a different device than the one they signed up on.
export async function confirmEmailVerification(
  token: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await sdk.auth.verification.confirm({ code: token })
    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

export async function signout(countryCode: string) {
  await sdk.auth.logout()

  await removeAuthToken()
  await safeRevalidateTag("customers")

  await removeCartId()
  await safeRevalidateTag("carts")

  redirect(`/${await getCurrentTenantSlug()}/${countryCode}/account`)
}

export type TransferCartResult = {
  ok: boolean
  error?: string
  clearedStaleCart?: boolean
}

export async function transferCart(): Promise<TransferCartResult> {
  const cartId = await getCartId()

  if (!cartId) {
    return { ok: true }
  }

  const headers = await getAuthHeaders()
  if (!("authorization" in headers)) {
    return { ok: false, error: "Sessão expirada. Inicie sessão novamente." }
  }

  try {
    await sdk.store.cart.transferCart(cartId, {}, headers)
    await safeRevalidateTag("carts")
    return { ok: true }
  } catch (error) {
    const fetchErr = error as FetchError & { status?: number }
    const status = fetchErr?.status
    const msg = fetchErr?.message || String(error)

    // Clear stale, completed, deleted, or cross-tenant carts so the user isn't
    // trapped with a permanent CartMismatchBanner loop.
    if (
      status === 400 ||
      status === 403 ||
      status === 404 ||
      status === 409 ||
      /not found|completed|another store|outra loja|already assigned|cannot be transferred/i.test(
        msg
      )
    ) {
      await removeCartId().catch(() => {})
      await safeRevalidateTag("carts")
      return { ok: true, clearedStaleCart: true }
    }

    return {
      ok: false,
      error: "Não foi possível transferir o carrinho neste momento.",
    }
  }
}

export const addCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<{ success: boolean; error: string | null }> => {
  const isDefaultBilling = (currentState.isDefaultBilling as boolean) || false
  const isDefaultShipping = (currentState.isDefaultShipping as boolean) || false

  const address = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    company: formData.get("company") as string,
    address_1: formData.get("address_1") as string,
    address_2: formData.get("address_2") as string,
    city: formData.get("city") as string,
    postal_code: formData.get("postal_code") as string,
    province: formData.get("province") as string,
    country_code: formData.get("country_code") as string,
    phone: formData.get("phone") as string,
    is_default_billing: isDefaultBilling,
    is_default_shipping: isDefaultShipping,
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .createAddress(address, {}, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const deleteCustomerAddress = async (
  addressId: string
): Promise<void> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.customer
    .deleteAddress(addressId, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const updateCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<{ success: boolean; error: string | null }> => {
  const addressId =
    (currentState.addressId as string) || (formData.get("addressId") as string)

  if (!addressId) {
    return { success: false, error: "Address ID is required" }
  }

  const address = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    company: formData.get("company") as string,
    address_1: formData.get("address_1") as string,
    address_2: formData.get("address_2") as string,
    city: formData.get("city") as string,
    postal_code: formData.get("postal_code") as string,
    province: formData.get("province") as string,
    country_code: formData.get("country_code") as string,
  } as HttpTypes.StoreUpdateCustomerAddress

  const phone = formData.get("phone") as string

  if (phone) {
    address.phone = phone
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .updateAddress(addressId, address, {}, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}
