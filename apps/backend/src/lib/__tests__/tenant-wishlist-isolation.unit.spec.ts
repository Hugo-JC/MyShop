/// <reference types="jest" />
import type { MedusaRequest } from "@medusajs/framework/http"
import {
  assertWishlistProductForTenant,
  buildHydratedWishlistCacheKey,
  buildWishlistOwnerCacheKey,
} from "../wishlist-helper"

describe("assertWishlistProductForTenant", () => {
  const graph = jest.fn()
  const req = {
    scope: {
      resolve: () => ({ graph }),
    },
  } as unknown as MedusaRequest

  beforeEach(() => {
    graph.mockReset()
  })

  it("queries only published products on the active tenant sales channel", async () => {
    graph.mockResolvedValue({
      data: [{ id: "prod_1", variants: [{ id: "variant_1" }] }],
    })

    await expect(
      assertWishlistProductForTenant(req, "sc_aurora", "prod_1", "variant_1")
    ).resolves.toBeUndefined()
    expect(graph).toHaveBeenCalledWith(
      expect.objectContaining({
        filters: {
          id: "prod_1",
          status: "published",
          sales_channels: { id: "sc_aurora" },
        },
      })
    )
  })

  it("rejects products and variants outside the tenant catalog", async () => {
    graph.mockResolvedValue({ data: [] })
    await expect(
      assertWishlistProductForTenant(req, "sc_aurora", "prod_other")
    ).rejects.toThrow("Produto ou variante nao disponivel nesta loja")

    graph.mockResolvedValue({
      data: [{ id: "prod_1", variants: [{ id: "variant_1" }] }],
    })
    await expect(
      assertWishlistProductForTenant(req, "sc_aurora", "prod_1", "variant_other")
    ).rejects.toThrow("Produto ou variante nao disponivel nesta loja")
  })

  it("uses store-scoped owner and hydrated wishlist cache keys", () => {
    expect(
      buildWishlistOwnerCacheKey({
        customerId: "cus_1",
        storeId: "store_a",
      })
    ).not.toEqual(
      buildWishlistOwnerCacheKey({
        customerId: "cus_1",
        storeId: "store_b",
      })
    )
    expect(
      buildHydratedWishlistCacheKey({
        wishlistId: "wishlist_1",
        storeId: "store_a",
        salesChannelId: "sc_a",
      })
    ).not.toEqual(
      buildHydratedWishlistCacheKey({
        wishlistId: "wishlist_1",
        storeId: "store_b",
        salesChannelId: "sc_b",
      })
    )
  })
})
