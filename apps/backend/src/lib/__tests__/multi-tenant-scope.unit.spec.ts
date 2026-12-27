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

import {
  scopeAdminProductsMiddleware,
  scopeAdminSalesChannelsMiddleware,
  scopeAdminStoresMiddleware,
  NO_STORE_CHANNEL,
} from "../admin-tenant-scope"
import { scopeAdminCustomersMiddleware } from "../admin-tenant-entities"
import StoreCustomerLink from "../../links/myshop-store-customer"

function makeExpress5Req(opts: {
  url: string
  method?: string
  body?: Record<string, unknown>
  initialQuery?: Record<string, unknown>
  activeStoreId?: string | null
  stores?: { id: string; name: string; slug: string; sales_channel_id: string }[]
  products?: Record<string, string[]>
  salesChannels?: Record<string, Record<string, unknown>>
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
      graph: async ({
        entity,
        filters,
      }: {
        entity: string
        filters: Record<string, unknown>
      }) => {
        if (entity === "sales_channel") {
          const id = String(filters.id)
          const row = opts.salesChannels?.[id]
          return { data: row ? [row] : [] }
        }
        if (entity === StoreCustomerLink.entryPoint) {
          return { data: [{ customer_id: "cus_a" }] }
        }
        const ids = Array.isArray(filters.id) ? filters.id : []
        return {
          data: ids
            .filter((id) => opts.products?.[id])
            .map((id) => ({
              id,
              sales_channels: opts.products![id].map((c) => ({ id: c })),
            })),
        }
      },
    },
  }
  const initialQuery = opts.initialQuery ?? {}
  // Mirrors Express 5: req.query is a getter-only prototype property returning
  // a fresh object on every read, so in-place mutations are silently lost.
  const proto = {
    get query() {
      return { ...initialQuery }
    },
  }
  const req = Object.create(proto)
  Object.assign(req, {
    originalUrl: opts.url,
    url: opts.url,
    method: opts.method ?? "GET",
    body: opts.body ?? {},
    auth_context: { actor_id: "user_1", actor_type: "user" },
    scope: { resolve: (key: string) => services[key] },
  })
  return req as any
}

function makeRes() {
  const res: any = { statusCode: 200, payload: null }
  res.status = (code: number) => ((res.statusCode = code), res)
  res.json = (payload: unknown) => ((res.payload = payload), res)
  return res
}

describe("core admin product scoping", () => {
  it("lists only the active store's products even with Express 5 getter req.query", async () => {
    const req = makeExpress5Req({
      url: "/admin/products?limit=20&sales_channel_id=sc_a",
      initialQuery: { limit: "20", sales_channel_id: "sc_a" },
      activeStoreId: "st_b",
    })
    const next = jest.fn()
    await scopeAdminProductsMiddleware(req, makeRes(), next)
    expect(req.query.limit).toBe("20")
    expect(req.query.sales_channel_id).toEqual(["sc_b"])
    expect(next).toHaveBeenCalled()
  })

  it("lists nothing when no active store can be chosen", async () => {
    const req = makeExpress5Req({ url: "/admin/products", activeStoreId: null })
    await scopeAdminProductsMiddleware(req, makeRes(), jest.fn())
    expect(req.query.sales_channel_id).toEqual([NO_STORE_CHANNEL])
  })

  it("creates new products in the active store's channel, whatever the form sent", async () => {
    const req = makeExpress5Req({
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
    const req = makeExpress5Req({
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
    const req = makeExpress5Req({ url: "/admin/products", method: "POST", activeStoreId: null })
    const res = makeRes()
    await scopeAdminProductsMiddleware(req, res, jest.fn())
    expect(res.statusCode).toBe(409)
  })
})

describe("core admin entity scoping on Express 5", () => {
  it("persists narrowed customer id filter on getter-only req.query", async () => {
    const req = makeExpress5Req({
      url: "/admin/customers?limit=20",
      initialQuery: { limit: "20" },
      activeStoreId: "st_a",
    })
    const next = jest.fn()
    await scopeAdminCustomersMiddleware(req, makeRes(), next)
    expect(req.query.limit).toBe("20")
    expect(req.query.id).toEqual(["cus_a"])
    expect(next).toHaveBeenCalled()
  })

  it("persists sales-channel list filter on getter-only req.query", async () => {
    const req = makeExpress5Req({
      url: "/admin/sales-channels?id=sc_b",
      initialQuery: { id: "sc_b" },
      activeStoreId: "st_a",
    })
    const next = jest.fn()
    await scopeAdminSalesChannelsMiddleware(req, makeRes(), next)
    expect(req.query.id).toEqual(["sc_a"])
    expect(next).toHaveBeenCalled()
  })
})

describe("core admin /admin/stores scoping", () => {
  it("rewrites default_sales_channel_id and default_sales_channel to the active store's channel", async () => {
    const req = makeExpress5Req({
      url: "/admin/stores?fields=+default_sales_channel",
      activeStoreId: "st_a",
      salesChannels: {
        sc_a: { id: "sc_a", name: "Loja A (a)", is_disabled: false },
      },
    })
    const res = makeRes()
    const next = jest.fn()
    await scopeAdminStoresMiddleware(req, res, next)
    expect(next).toHaveBeenCalled()

    res.json({
      stores: [
        {
          id: "store_global",
          default_sales_channel_id: "sc_global",
          default_sales_channel: { id: "sc_global", name: "Default Sales Channel" },
        },
      ],
    })
    await new Promise((resolve) => setImmediate(resolve))

    expect(res.payload.stores[0].default_sales_channel_id).toBe("sc_a")
    expect(res.payload.stores[0].default_sales_channel).toEqual({
      id: "sc_a",
      name: "Loja A (a)",
      is_disabled: false,
    })
  })

  it("clears default_sales_channel_id when no active store is selected", async () => {
    const req = makeExpress5Req({
      url: "/admin/stores",
      activeStoreId: null,
    })
    const res = makeRes()
    await scopeAdminStoresMiddleware(req, res, jest.fn())

    res.json({
      stores: [{ id: "store_global", default_sales_channel_id: "sc_global" }],
    })
    expect(res.payload.stores[0].default_sales_channel_id).toBeNull()
  })

  it("strips matching default_sales_channel_id and blocks foreign ones on POST", async () => {
    const ownReq = makeExpress5Req({
      url: "/admin/stores/store_global",
      method: "POST",
      activeStoreId: "st_a",
      body: { name: "Renamed", default_sales_channel_id: "sc_a" },
    })
    const ownNext = jest.fn()
    await scopeAdminStoresMiddleware(ownReq, makeRes(), ownNext)
    expect(ownNext).toHaveBeenCalled()
    expect(ownReq.body.default_sales_channel_id).toBeUndefined()
    expect(ownReq.body.name).toBe("Renamed")

    const foreignReq = makeExpress5Req({
      url: "/admin/stores/store_global",
      method: "POST",
      activeStoreId: "st_a",
      body: { default_sales_channel_id: "sc_b" },
    })
    const foreignRes = makeRes()
    const foreignNext = jest.fn()
    await scopeAdminStoresMiddleware(foreignReq, foreignRes, foreignNext)
    expect(foreignRes.statusCode).toBe(403)
    expect(foreignNext).not.toHaveBeenCalled()
  })

  it("allows ProductCreate follow-up fetch on the rewritten sales channel id and rejects global id", async () => {
    const ownChannelReq = makeExpress5Req({
      url: "/admin/sales-channels/sc_a",
      activeStoreId: "st_a",
    })
    const ownNext = jest.fn()
    await scopeAdminSalesChannelsMiddleware(ownChannelReq, makeRes(), ownNext)
    expect(ownNext).toHaveBeenCalled()

    const globalChannelReq = makeExpress5Req({
      url: "/admin/sales-channels/sc_global",
      activeStoreId: "st_a",
    })
    const globalRes = makeRes()
    const globalNext = jest.fn()
    await scopeAdminSalesChannelsMiddleware(globalChannelReq, globalRes, globalNext)
    expect(globalRes.statusCode).toBe(404)
    expect(globalNext).not.toHaveBeenCalled()
  })
})
