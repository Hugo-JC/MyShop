/// <reference types="jest" />
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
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
