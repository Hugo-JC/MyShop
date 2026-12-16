/// <reference types="jest" />
import { resolveTenantContext } from "../tenant-resolution"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  DEFAULT_TENANT_SLUG,
  normalizeTenantSlug,
  resolveTenantPath,
  resolveTenantSlug,
} from "../../../../storefront/src/lib/tenant"

describe("resolveTenantContext", () => {
  const activeStore = {
    id: "store_1",
    name: "Aurora Cove",
    slug: "aurora-cove",
    status: "active",
    sales_channel_id: "sc_1",
    primary_domain: "aurora.example",
  }
  const listMyshopStores = jest.fn()
  const scope = {
    resolve: <T>(name: string) =>
      (name === ContainerRegistrationKeys.QUERY
        ? { graph }
        : { listMyshopStores }) as T,
  }
  const graph = jest.fn()

  beforeEach(() => {
    listMyshopStores.mockReset()
    graph.mockReset()
    graph.mockResolvedValue({
      data: [
        { id: activeStore.id, sales_channel: [{ id: activeStore.sales_channel_id }] },
      ],
    })
  })

  it("uses the request tenant header and normalizes its slug", async () => {
    listMyshopStores.mockResolvedValue([activeStore])

    await expect(
      resolveTenantContext(scope, null, {
        "x-mystore-tenant": "  AURORA-COVE ",
      })
    ).resolves.toEqual(activeStore)
    expect(listMyshopStores).toHaveBeenCalledWith(
      { slug: "aurora-cove" },
      expect.objectContaining({ take: 1 })
    )
  })

  it("rejects a query tenant that conflicts with the request header", async () => {
    listMyshopStores.mockResolvedValue([activeStore])

    await expect(
      resolveTenantContext(scope, "other-tenant", {
        "x-mystore-tenant": "aurora-cove",
      })
    ).rejects.toThrow("Tenant solicitado nao corresponde ao contexto do pedido")
  })

  it("rejects malformed tenant slugs before querying stores", async () => {
    await expect(
      resolveTenantContext(scope, "../aurora", {})
    ).rejects.toThrow("Identificador da loja invalido")
    await expect(resolveTenantContext(scope, "api", {})).rejects.toThrow(
      "Identificador da loja invalido"
    )
    for (const reservedSlug of [
      "admin",
      "login",
      "register",
      "dashboard",
      "account",
      "auth",
      "checkout",
      "settings",
    ]) {
      await expect(
        resolveTenantContext(scope, reservedSlug, {})
      ).rejects.toThrow("Identificador da loja invalido")
    }
    await expect(resolveTenantContext(scope, "", {})).rejects.toThrow(
      "Identificador da loja invalido"
    )
    expect(listMyshopStores).not.toHaveBeenCalled()
  })

  it("fails closed for missing or inactive tenants", async () => {
    listMyshopStores.mockResolvedValue([])
    await expect(
      resolveTenantContext(scope, "unknown-tenant", {})
    ).rejects.toThrow("Loja nao encontrada ou suspensa")

    listMyshopStores.mockResolvedValue([
      { ...activeStore, status: "suspended" },
    ])
    await expect(
      resolveTenantContext(scope, "aurora-cove", {})
    ).rejects.toThrow("Loja nao encontrada ou suspensa")
  })

  it("fails closed when the stored sales channel is not linked to the store", async () => {
    listMyshopStores.mockResolvedValue([activeStore])
    graph.mockResolvedValue({
      data: [{ id: activeStore.id, sales_channel: [{ id: "sc_other" }] }],
    })

    await expect(
      resolveTenantContext(scope, "aurora-cove", {})
    ).rejects.toThrow("Canal de vendas nao associado a esta loja")
  })

  it("fails closed if a sales channel is assigned to multiple tenants", async () => {
    listMyshopStores
      .mockResolvedValueOnce([activeStore])
      .mockResolvedValueOnce([activeStore, { ...activeStore, id: "store_2" }])

    await expect(
      resolveTenantContext(scope, "aurora-cove", {})
    ).rejects.toThrow("Canal de vendas associado a mais de uma loja")
  })

  it("distinguishes canonical, legacy, reserved, and unknown tenant paths", () => {
    const countries = new Set(["dk", "us"])

    expect(resolveTenantPath(["aurora-cove", "dk", "products"], countries)).toEqual({
      kind: "tenant",
      tenantSlug: "aurora-cove",
      countryCode: "dk",
      routeSegments: ["products"],
    })
    expect(resolveTenantPath(["dk", "products"], countries)).toEqual({
      kind: "legacy",
      countryCode: "dk",
      suffix: ["products"],
    })
    expect(resolveTenantPath([], countries)).toEqual({ kind: "root" })
    expect(resolveTenantPath(["lndpage"], countries)).toEqual({
      kind: "landing",
    })
    expect(resolveTenantPath(["myshop", "dk"], countries)).toEqual({
      kind: "not-found",
      reason: "reserved",
      requestedSlug: "myshop",
    })
    expect(resolveTenantPath(["missing-shop", "dk"], countries)).toEqual({
      kind: "not-found",
      reason: "missing",
      requestedSlug: "missing-shop",
    })
    expect(resolveTenantPath(["zz", "dk"], countries)).toEqual({
      kind: "not-found",
      reason: "missing",
      requestedSlug: "zz",
    })
    expect(resolveTenantPath(["api", "dk"], countries)).toEqual({
      kind: "not-found",
      reason: "reserved",
      requestedSlug: "api",
    })
    expect(normalizeTenantSlug("api")).toBeNull()
    expect(normalizeTenantSlug("myshop")).toBeNull()
    for (const reservedSlug of [
      "myshop",
      "mystore",
      "lndpage",
      "admin",
      "login",
      "register",
      "dashboard",
      "account",
      "auth",
      "checkout",
      "settings",
    ]) {
      expect(normalizeTenantSlug(reservedSlug)).toBeNull()
      expect(resolveTenantPath([reservedSlug, "dk"], countries)).toEqual({
        kind: "not-found",
        reason: "reserved",
        requestedSlug: reservedSlug,
      })
    }
    expect(resolveTenantPath(["zz", "products"], countries)).toEqual({
      kind: "legacy",
      countryCode: null,
      suffix: ["products"],
    })
    expect(normalizeTenantSlug("bad tenant")).toBeNull()
    expect(resolveTenantSlug(["bad tenant"])).toBe(DEFAULT_TENANT_SLUG)
  })
})
