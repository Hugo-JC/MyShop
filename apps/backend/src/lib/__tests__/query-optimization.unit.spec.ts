/// <reference types="jest" />
import {
  bumpCacheNamespaceVersion,
  deleteCachedKey,
  getCachedJson,
  getCacheHealthStats,
  getCacheNamespaceVersion,
  setCachedJson,
} from "../cache"
import {
  buildCatalogCacheKey,
  clampPagination,
  sortCatalogSummaries,
  summarizeProductRow,
} from "../catalog-cache"
import { buildWishlistOwnerCacheKey } from "../wishlist-helper"
import { chunkIds } from "../../search/helpers/pricing"
import { Migration20261213150000 } from "../../modules/myshop/migrations/Migration20261213150000"
import { Migration20261213150500 } from "../../modules/wishlist/migrations/Migration20261213150500"

describe("catalog cache helpers", () => {
  it("clamps limit and offset safely", () => {
    expect(clampPagination(undefined, undefined, 100, 20)).toEqual({
      limit: 20,
      offset: 0,
    })
    expect(clampPagination(500, -10, 100, 20)).toEqual({
      limit: 100,
      offset: 0,
    })
    expect(clampPagination(0, 15, 50, 10)).toEqual({
      limit: 1,
      offset: 15,
    })
  })

  it("builds deterministic versioned cache keys", () => {
    const keyA = buildCatalogCacheKey({
      version: 3,
      salesChannelId: "sc_1",
      regionId: "reg_eu",
      currencyCode: "EUR",
      categoryIds: ["cat_b", "cat_a", "cat_a"],
      tagIds: ["tag_2", "tag_1"],
      q: "  Shirt ",
      sort: "price:asc",
      limit: 24,
      offset: 0,
    })

    const keyB = buildCatalogCacheKey({
      version: 3,
      salesChannelId: "sc_1",
      regionId: "reg_eu",
      currencyCode: "eur",
      categoryIds: ["cat_a", "cat_b"],
      tagIds: ["tag_1", "tag_2"],
      q: "shirt",
      sort: "price:asc",
      limit: 24,
      offset: 0,
    })

    expect(keyA).toBe(keyB)
    expect(keyA.startsWith("ms:v1:catalog:v3:global:sc_1:reg_eu:eur:")).toBe(true)
  })

  it("summarizes variant pricing and sorts with null prices last", () => {
    const discounted = summarizeProductRow(
      {
        id: "prod_1",
        title: "Obsidian Tee",
        handle: "obsidian-tee",
        variants: [
          {
            id: "var_1",
            calculated_price: {
              calculated_amount: 40,
              original_amount: 55,
              currency_code: "eur",
            },
          },
          {
            id: "var_2",
            calculated_price: {
              calculated_amount: 60,
              original_amount: 60,
              currency_code: "eur",
            },
          },
        ],
      },
      "eur"
    )

    const unpriced = summarizeProductRow(
      {
        id: "prod_2",
        title: "Archive Item",
        handle: "archive-item",
        variants: [{ id: "var_3", calculated_price: null }],
      },
      "eur"
    )

    const cheaper = summarizeProductRow(
      {
        id: "prod_3",
        title: "Basic Cap",
        handle: "basic-cap",
        variants: [
          {
            id: "var_4",
            calculated_price: {
              calculated_amount: 25,
              original_amount: 25,
              currency_code: "eur",
            },
          },
        ],
      },
      "eur"
    )

    expect(discounted.min_price).toBe(40)
    expect(discounted.max_price).toBe(60)
    expect(discounted.original_price).toBe(55)
    expect(discounted.on_sale).toBe(true)

    const sortedAsc = sortCatalogSummaries(
      [discounted, unpriced, cheaper],
      "price:asc"
    )
    expect(sortedAsc.map((p) => p.id)).toEqual(["prod_3", "prod_1", "prod_2"])

    const sortedDesc = sortCatalogSummaries(
      [discounted, unpriced, cheaper],
      "price:desc"
    )
    expect(sortedDesc.map((p) => p.id)).toEqual(["prod_1", "prod_3", "prod_2"])
  })
})

describe("cache service versioning and stats", () => {
  it("tracks namespace version bumps, hits, misses, and key deletion", async () => {
    const initialVer = await getCacheNamespaceVersion("test-ns")
    const bumpedVer = await bumpCacheNamespaceVersion("test-ns")
    expect(bumpedVer).toBe(initialVer + 1)

    await setCachedJson("test:key:1", { ok: true }, 60)
    expect(await getCachedJson<{ ok: boolean }>("test:key:1")).toEqual({
      ok: true,
    })
    expect(await getCachedJson("test:key:missing")).toBeNull()

    await deleteCachedKey("test:key:1")
    expect(await getCachedJson("test:key:1")).toBeNull()

    const stats = getCacheHealthStats()
    expect(stats.hits).toBeGreaterThanOrEqual(1)
    expect(stats.misses).toBeGreaterThanOrEqual(2)
    expect(stats.hitRate).toBeGreaterThan(0)
  })
})

describe("search pricing chunking and wishlist owner keys", () => {
  it("deduplicates and chunks product IDs into bounded batches", () => {
    const ids = Array.from({ length: 250 }, (_, idx) => `prod_${idx}`)
    ids.push("prod_0", "prod_1")

    const batches = chunkIds(ids, 100)
    expect(batches).toHaveLength(3)
    expect(batches[0]).toHaveLength(100)
    expect(batches[1]).toHaveLength(100)
    expect(batches[2]).toHaveLength(50)
  })

  it("builds deterministic wishlist owner cache keys", () => {
    expect(buildWishlistOwnerCacheKey({ customerId: "cus_1" })).toBe(
      "mystore:wishlist-owner:v2:store:default:customer:cus_1"
    )
    expect(buildWishlistOwnerCacheKey({ guestTokenHash: "hash_1" })).toBe(
      "mystore:wishlist-owner:v2:store:default:guest:hash_1"
    )
    expect(buildWishlistOwnerCacheKey({})).toBeNull()
  })
})

describe("additive PostgreSQL index migrations", () => {
  it("declares composite and partial indexes cleanly", async () => {
    const myshopSql: string[] = []
    const myshopMigration = Object.create(
      Migration20261213150000.prototype
    ) as Migration20261213150000 & { addSql: (sql: string) => void }
    myshopMigration.addSql = (sql: string) => myshopSql.push(sql)
    await myshopMigration.up()

    expect(
      myshopSql.some((s) => s.includes("IDX_myshop_store_status_created_at"))
    ).toBe(true)
    expect(
      myshopSql.some((s) =>
        s.includes("IDX_theme_publication_store_pub_number")
      )
    ).toBe(true)
    expect(
      myshopSql.every((s) => s.includes("CREATE INDEX IF NOT EXISTS"))
    ).toBe(true)

    const wishlistSql: string[] = []
    const wishlistMigration = Object.create(
      Migration20261213150500.prototype
    ) as Migration20261213150500 & { addSql: (sql: string) => void }
    wishlistMigration.addSql = (sql: string) => wishlistSql.push(sql)
    await wishlistMigration.up()

    expect(
      wishlistSql.some((s) => s.includes("IDX_wishlist_customer_id_unique"))
    ).toBe(true)
    expect(
      wishlistSql.some((s) => s.includes("IDX_wishlist_item_wishlist_product"))
    ).toBe(true)
  })
})
