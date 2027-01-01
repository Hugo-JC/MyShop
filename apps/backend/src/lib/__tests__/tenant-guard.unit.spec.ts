/// <reference types="jest" />
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  enforceTenantCartScopeMiddleware,
  enforceTenantProductScopeMiddleware,
  TenantScopedRequest,
} from "../tenant-guard"

describe("enforceTenantProductScopeMiddleware", () => {
  const graph = jest.fn()
  const status = jest.fn()
  const json = jest.fn()
  const next = jest.fn()
  const response = { status, json } as unknown as MedusaResponse

  beforeEach(() => {
    graph.mockReset()
    status.mockReset()
    json.mockReset()
    next.mockReset()
    status.mockReturnValue(response)
  })

  it("hides a product linked to another store's sales channel", async () => {
    graph.mockResolvedValue({
      data: [
        {
          id: "prod_shared",
          sales_channels: [{ id: "sc_store_a" }, { id: "sc_store_b" }],
        },
      ],
    })
    const req = {
      path: "/store/products/prod_shared",
      params: {},
      scope: { resolve: () => ({ graph }) },
      myshop_tenant: { sales_channel_id: "sc_store_a" },
    } as unknown as TenantScopedRequest & MedusaRequest

    await enforceTenantProductScopeMiddleware(req, response, next)

    expect(status).toHaveBeenCalledWith(404)
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ type: "not_found" })
    )
    expect(next).not.toHaveBeenCalled()
  })

  it("allows a product linked only to the active store's channel", async () => {
    graph.mockResolvedValue({
      data: [
        {
          id: "prod_owned",
          sales_channels: [{ id: "sc_store_a" }],
        },
      ],
    })
    const req = {
      path: "/store/products/prod_owned",
      params: {},
      scope: { resolve: () => ({ graph }) },
      myshop_tenant: { sales_channel_id: "sc_store_a" },
    } as unknown as TenantScopedRequest & MedusaRequest

    await enforceTenantProductScopeMiddleware(req, response, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect(status).not.toHaveBeenCalled()
  })

  it("handles malformed percent-encoding in product paths without throwing", async () => {
    graph.mockResolvedValue({ data: [] })
    const req = {
      path: "/store/products/%E0%A4%A",
      params: {},
      scope: { resolve: () => ({ graph }) },
      myshop_tenant: { sales_channel_id: "sc_store_a" },
    } as unknown as TenantScopedRequest & MedusaRequest

    await enforceTenantProductScopeMiddleware(req, response, next)

    expect(next).toHaveBeenCalledTimes(1)
  })

  it("scopes /store/products list query even when req.query is an Express 5 getter", async () => {
    const proto = {
      get query() {
        return { limit: "12", sales_channel_id: "sc_other" }
      },
    }
    const req = Object.create(proto) as TenantScopedRequest & MedusaRequest
    Object.assign(req, {
      path: "/store/products",
      params: {},
      scope: { resolve: () => ({ graph }) },
      myshop_tenant: { sales_channel_id: "sc_store_a" },
    })

    await enforceTenantProductScopeMiddleware(req, response, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect((req.query as Record<string, unknown>).limit).toBe("12")
    expect((req.query as Record<string, unknown>).sales_channel_id).toEqual([
      "sc_store_a",
    ])
  })
})

describe("enforceTenantCartScopeMiddleware", () => {
  const graph = jest.fn()
  const status = jest.fn()
  const json = jest.fn()
  const next = jest.fn()
  const response = { status, json } as unknown as MedusaResponse

  beforeEach(() => {
    graph.mockReset()
    status.mockReset()
    json.mockReset()
    next.mockReset()
    status.mockReturnValue(response)
  })

  it("sanitizes null metadata and strips sales_channel_id on cart update", async () => {
    graph.mockResolvedValue({
      data: [
        {
          id: "cart_1",
          sales_channel_id: "sc_store_a",
          metadata: { myshop_store_id: "store_a" },
        },
      ],
    })
    const req = {
      method: "POST",
      path: "/store/carts/cart_1",
      params: { id: "cart_1" },
      body: { sales_channel_id: "sc_evil", metadata: null, email: "a@b.ao" },
      scope: { resolve: () => ({ graph }) },
      myshop_tenant: {
        id: "store_a",
        slug: "store-a",
        sales_channel_id: "sc_store_a",
      },
    } as unknown as TenantScopedRequest & MedusaRequest

    await enforceTenantCartScopeMiddleware(req, response, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect((req.body as Record<string, unknown>).sales_channel_id).toBeUndefined()
    expect((req.body as Record<string, unknown>).metadata).toBeUndefined()
    expect((req.body as Record<string, unknown>).email).toBe("a@b.ao")
  })

  it("re-stamps tenant metadata when client tries to override myshop_store_id", async () => {
    graph.mockResolvedValue({
      data: [
        {
          id: "cart_1",
          sales_channel_id: "sc_store_a",
          metadata: { myshop_store_id: "store_a" },
        },
      ],
    })
    const req = {
      method: "POST",
      path: "/store/carts/cart_1",
      params: { id: "cart_1" },
      body: {
        metadata: {
          myshop_store_id: "store_evil",
          mystore_flag: true,
          note: "ligar antes",
        },
      },
      scope: { resolve: () => ({ graph }) },
      myshop_tenant: {
        id: "store_a",
        slug: "store-a",
        sales_channel_id: "sc_store_a",
      },
    } as unknown as TenantScopedRequest & MedusaRequest

    await enforceTenantCartScopeMiddleware(req, response, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect((req.body as Record<string, unknown>).metadata).toEqual({
      note: "ligar antes",
      myshop_store_id: "store_a",
      myshop_store_slug: "store-a",
    })
  })
})
