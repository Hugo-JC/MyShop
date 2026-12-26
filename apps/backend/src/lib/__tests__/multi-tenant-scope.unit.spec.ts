import { pickActiveStore, productBelongsToChannel } from "../admin-tenant-scope"
import { expectedChannelIdentity, pickChannelOwner } from "../store-channel-repair"
import { isDedicatedSalesChannelForStore } from "../store-cleanup"
import { cleanEnvValue, looksLikeB2KeyId, resolveStorageConfig } from "../integrations-status"

describe("admin active store", () => {
  const owned = [{ id: "a" }, { id: "b" }]

  it("uses the requested store only when the admin owns it", () => {
    expect(pickActiveStore(owned, "b")?.id).toBe("b")
    expect(pickActiveStore(owned, "someone-else")).toBeNull()
  })

  it("falls back to the only store, never to one of many", () => {
    expect(pickActiveStore([{ id: "only" }], null)?.id).toBe("only")
    expect(pickActiveStore(owned, null)).toBeNull()
    expect(pickActiveStore([], "a")).toBeNull()
  })

  it("product belongs only when sold in the active channel", () => {
    expect(productBelongsToChannel(["sc_1", "sc_2"], "sc_1")).toBe(true)
    expect(productBelongsToChannel(["sc_2"], "sc_1")).toBe(false)
    expect(productBelongsToChannel(undefined, "sc_1")).toBe(false)
    expect(productBelongsToChannel(["sc_1"], null)).toBe(false)
  })
})

describe("store channel repair", () => {
  it("keeps a shared channel with the oldest store", () => {
    const owner = pickChannelOwner([
      { id: "new", created_at: "2026-12-20T00:00:00Z" },
      { id: "old", created_at: "2026-01-01T00:00:00Z" },
    ])
    expect(owner?.id).toBe("old")
  })

  it("names the channel so the storefront recognises it after a rename", () => {
    const store = { name: "Nulled Soft", slug: "nulledsoft" }
    const identity = expectedChannelIdentity(store)
    expect(isDedicatedSalesChannelForStore({ id: "sc", ...identity }, store)).toBe(true)
    expect(
      isDedicatedSalesChannelForStore({ id: "sc", ...identity }, { name: "Outra", slug: "outra" })
    ).toBe(false)
  })
})

describe("storage env cleaning", () => {
  it("strips quotes pasted around .env values", () => {
    expect(cleanEnvValue(' "abc" ')).toBe("abc")
    expect(cleanEnvValue("'x'")).toBe("x")
    expect(cleanEnvValue("   ")).toBeUndefined()
  })

  it("recognises Backblaze key IDs", () => {
    expect(looksLikeB2KeyId("0014aa2bb3cc4dd0000000001")).toBe(true)
    expect(looksLikeB2KeyId("a1b2c3d4e5f6")).toBe(true)
    expect(looksLikeB2KeyId("K004abcdefSECRET")).toBe(false)
  })

  it("MYSHOP_STORAGE_DRIVER=local forces local uploads", () => {
    const cfg = resolveStorageConfig({
      MYSHOP_STORAGE_DRIVER: "local",
      B2_BUCKET: "b",
      B2_KEY_ID: "a1b2c3d4e5f6",
      B2_APPLICATION_KEY: "s",
      B2_ENDPOINT: "https://s3.us-west-004.backblazeb2.com",
    })
    expect(cfg.provider).toBe("local")
    expect(cfg.configured).toBe(false)
  })
})

import { scopeAdminProductsMiddleware, NO_STORE_CHANNEL } from "../admin-tenant-scope"

function makeReq(opts: {
  url: string
  method?: string
  body?: Record<string, unknown>
  activeStoreId?: string | null
  stores?: { id: string; name: string; slug: string; sales_channel_id: string }[]
  products?: Record<string, string[]>
}) {
  const stores = opts.stores ?? [
    { id: "st_a", name: "A", slug: "a", sales_channel_id: "sc_a" },
    { id: "st_b", name: "B", slug: "b", sales_channel_id: "sc_b" },
  ]
  const services: Record<string, unknown> = {
    myshop: { listMyshopStores: async () => stores },
    user: {
      retrieveUser: async () => ({
        id: "user_1",
        metadata: { myshop_active_store_id: opts.activeStoreId ?? null },
      }),
    },
    query: {
      graph: async ({ filters }: { filters: { id: string[] } }) => ({
        data: filters.id
          .filter((id) => opts.products?.[id])
          .map((id) => ({ id, sales_channels: opts.products![id].map((c) => ({ id: c })) })),
      }),
    },
  }
  return {
    originalUrl: opts.url,
    url: opts.url,
    method: opts.method ?? "GET",
    query: {} as Record<string, unknown>,
    body: opts.body ?? {},
    auth_context: { actor_id: "user_1", actor_type: "user" },
    scope: { resolve: (key: string) => services[key] },
  } as any
}

function makeRes() {
  const res: any = { statusCode: 200, payload: null }
  res.status = (code: number) => ((res.statusCode = code), res)
  res.json = (payload: unknown) => ((res.payload = payload), res)
  return res
}

describe("core admin product scoping", () => {
  it("lists only the active store's products", async () => {
    const req = makeReq({ url: "/admin/products?limit=20", activeStoreId: "st_b" })
    const next = jest.fn()
    await scopeAdminProductsMiddleware(req, makeRes(), next)
    expect(req.query.sales_channel_id).toEqual(["sc_b"])
    expect(next).toHaveBeenCalled()
  })

  it("lists nothing when no active store can be chosen", async () => {
    const req = makeReq({ url: "/admin/products", activeStoreId: null })
    await scopeAdminProductsMiddleware(req, makeRes(), jest.fn())
    expect(req.query.sales_channel_id).toEqual([NO_STORE_CHANNEL])
  })

  it("creates new products in the active store's channel, whatever the form sent", async () => {
    const req = makeReq({
      url: "/admin/products",
      method: "POST",
      activeStoreId: "st_a",
      body: { title: "T-shirt", sales_channels: [{ id: "sc_default" }] },
    })
    const next = jest.fn()
    await scopeAdminProductsMiddleware(req, makeRes(), next)
    expect(req.body.sales_channels).toEqual([{ id: "sc_a" }])
    expect(next).toHaveBeenCalled()
  })

  it("answers 404 for another store's product", async () => {
    const req = makeReq({
      url: "/admin/products/prod_x",
      activeStoreId: "st_a",
      products: { prod_x: ["sc_other"] },
    })
    const res = makeRes()
    const next = jest.fn()
    await scopeAdminProductsMiddleware(req, res, next)
    expect(res.statusCode).toBe(404)
    expect(next).not.toHaveBeenCalled()
  })

  it("refuses creating a product without an active store", async () => {
    const req = makeReq({ url: "/admin/products", method: "POST", activeStoreId: null })
    const res = makeRes()
    await scopeAdminProductsMiddleware(req, res, jest.fn())
    expect(res.statusCode).toBe(409)
  })
})
