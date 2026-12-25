/// <reference types="jest" />
import { resolveTenantContext } from "../tenant-resolution"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  DEFAULT_TENANT_SLUG,
  normalizeTenantSlug,
  resolveTenantPath,
  resolveTenantSlug,
} from "../../../../storefront/src/lib/tenant"
import MyshopModuleService from "../../modules/myshop/service"

jest.mock("../cache", () => ({
  getCachedJson: jest.fn().mockResolvedValue(null),
  setCachedJson: jest.fn().mockResolvedValue(undefined),
}))

describe("resolveTenantContext", () => {
  const activeStore = {
    id: "store_1",
    name: "Aurora Cove",
    slug: "aurora-cove",
    status: "active",
    sales_channel_id: "sc_1",
    primary_domain: "aurora.example",
    medusa_store_id: null,
    default_country_code: "dk",
  }
  const listMyshopStores = jest.fn()
  const myshopService = {
    listMyshopStores,
  } as unknown as MyshopModuleService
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
    graph.mockImplementation(async ({ entity }: { entity: string }) => {
      if (entity === "myshop_store") {
        return {
          data: [
            {
              id: activeStore.id,
              sales_channel: [{ id: activeStore.sales_channel_id }],
            },
          ],
        }
      }
      if (entity === "sales_channel") {
        return {
          data: [
            {
              id: activeStore.sales_channel_id,
              description:
                "Dedicated sales channel for MyShop tenant aurora-cove",
            },
          ],
        }
      }
      return { data: [] }
    })
  })

  it("uses the request tenant header and normalizes its slug", async () => {
    listMyshopStores.mockResolvedValue([activeStore])

    await expect(
      resolveTenantContext(myshopService, {
        headerSlug: "  AURORA-COVE ",
        scope,
      })
    ).resolves.toMatchObject({
      ok: true,
      status: "active",
      store: activeStore,
    })
    expect(listMyshopStores).toHaveBeenCalledWith(
      { slug: "aurora-cove" },
      expect.objectContaining({ take: 1 })
    )
  })

  it("rejects a query tenant that conflicts with the request header", async () => {
    listMyshopStores.mockResolvedValue([activeStore])

    await expect(
      resolveTenantContext(myshopService, {
        slug: "other-tenant",
        headerSlug: "aurora-cove",
        scope,
      })
    ).resolves.toMatchObject({
      ok: false,
      status: "invalid_slug",
      message: expect.stringContaining(
        "Tenant solicitado nao corresponde ao contexto do pedido"
      ),
    })
  })

  it("rejects malformed tenant slugs before querying stores", async () => {
    await expect(
      resolveTenantContext(myshopService, { slug: "../aurora", scope })
    ).resolves.toMatchObject({ ok: false, status: "invalid_slug" })
    await expect(
      resolveTenantContext(myshopService, { slug: "api", scope })
    ).resolves.toMatchObject({ ok: false, status: "reserved_slug" })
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
        resolveTenantContext(myshopService, { slug: reservedSlug, scope })
      ).resolves.toMatchObject({ ok: false, status: "reserved_slug" })
    }
    await expect(
      resolveTenantContext(myshopService, { slug: "", scope })
    ).resolves.toMatchObject({ ok: false, status: "not_found" })
    expect(listMyshopStores).not.toHaveBeenCalled()
  })

  it("fails closed for missing or inactive tenants", async () => {
    listMyshopStores.mockResolvedValue([])
    await expect(
      resolveTenantContext(myshopService, { slug: "unknown-tenant", scope })
    ).resolves.toMatchObject({ ok: false, status: "not_found" })

    listMyshopStores.mockResolvedValue([
      { ...activeStore, status: "suspended" },
    ])
    await expect(
      resolveTenantContext(myshopService, { slug: "aurora-cove", scope })
    ).resolves.toMatchObject({ ok: false, status: "suspended" })
  })

  it("fails closed when the stored sales channel is not linked to the store", async () => {
    listMyshopStores.mockResolvedValue([activeStore])
    graph.mockResolvedValue({
      data: [{ id: activeStore.id, sales_channel: [{ id: "sc_other" }] }],
    })

    await expect(
      resolveTenantContext(myshopService, { slug: "aurora-cove", scope })
    ).resolves.toMatchObject({
      ok: false,
      status: "channel_conflict",
      message: expect.stringContaining("Canal de vendas nao associado a esta loja"),
    })
  })

  it("fails closed if a sales channel is assigned to multiple tenants", async () => {
    listMyshopStores
      .mockResolvedValueOnce([activeStore])
      .mockResolvedValueOnce([activeStore, { ...activeStore, id: "store_2" }])

    await expect(
      resolveTenantContext(myshopService, { slug: "aurora-cove", scope })
    ).resolves.toMatchObject({
      ok: false,
      status: "channel_conflict",
      message: expect.stringContaining(
        "Canal de vendas associado a mais de uma loja"
      ),
    })
  })

  it("fails closed when a store is linked to a non-dedicated global channel", async () => {
    listMyshopStores.mockResolvedValue([activeStore])
    graph.mockImplementation(async ({ entity }: { entity: string }) => {
      if (entity === "myshop_store") {
        return {
          data: [
            { id: activeStore.id, sales_channel: [{ id: activeStore.sales_channel_id }] },
          ],
        }
      }
      if (entity === "sales_channel") {
        return {
          data: [{ id: activeStore.sales_channel_id, name: "Default Sales Channel" }],
        }
      }
      return { data: [] }
    })

    await expect(
      resolveTenantContext(myshopService, { slug: "aurora-cove", scope })
    ).resolves.toMatchObject({
      ok: false,
      status: "channel_conflict",
      message: expect.stringContaining("Canal de vendas nao e exclusivo desta loja"),
    })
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
