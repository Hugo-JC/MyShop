import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  getDisplaySku,
  maskProductSkusInPayload,
  resolveUniqueStoreSku,
} from "../product-sku"
import {
  getDisplayTaxonomyValue,
  isTaxonomyOwnedByStore,
  maskTaxonomyValuesInPayload,
  pickUniqueTaxonomyHandle,
  resolveUniqueTaxonomyValue,
  stampStoreMetadata,
} from "../taxonomy-scope"
import {
  selectExclusiveStoreProductIds,
  selectExclusiveStoreTaxonomyIds,
} from "../store-cleanup"
import {
  resolveSafePublicImageMimeType,
  resolveTigrisCandidateBuckets,
} from "../tigris-storage"

describe("per-store SKU isolation", () => {
  it("keeps unused SKU verbatim", () => {
    const res = resolveUniqueStoreSku({
      desiredSku: "CAM-001",
      storeId: "store_a",
      storeSlug: "loja-a",
      salesChannelId: "sc_a",
      existingVariants: [],
    })
    assert.deepEqual(res, {
      ok: true,
      dbSku: "CAM-001",
      displaySku: "CAM-001",
      scoped: false,
    })
  })

  it("rejects duplicate SKU inside the same store", () => {
    const res = resolveUniqueStoreSku({
      desiredSku: "CAM-001",
      storeId: "store_a",
      storeSlug: "loja-a",
      salesChannelId: "sc_a",
      existingVariants: [
        {
          id: "var_1",
          sku: "CAM-001",
          salesChannelIds: ["sc_a"],
        },
      ],
    })
    assert.equal(res.ok, false)
    if (!res.ok) {
      assert.match(res.message, /CAM-001/)
    }
  })

  it("allows the same SKU in another store with --ms-* suffix and preserves displaySku", () => {
    const res = resolveUniqueStoreSku({
      desiredSku: "CAM-001",
      storeId: "store_b",
      storeSlug: "loja-b",
      salesChannelId: "sc_b",
      existingVariants: [
        {
          id: "var_1",
          sku: "CAM-001",
          metadata: { myshop_store_id: "store_a", myshop_sku: "CAM-001" },
          salesChannelIds: ["sc_a"],
        },
      ],
    })
    assert.equal(res.ok, true)
    if (res.ok) {
      assert.equal(res.displaySku, "CAM-001")
      assert.equal(res.scoped, true)
      assert.equal(res.dbSku, "CAM-001--ms-loja-b")
      assert.equal(getDisplaySku(res.dbSku), "CAM-001")
      assert.equal(getDisplaySku(res.dbSku, { myshop_sku: "CAM-001" }), "CAM-001")
    }
  })

  it("rejects duplicate masked SKU inside the second store", () => {
    const res = resolveUniqueStoreSku({
      desiredSku: "CAM-001",
      storeId: "store_b",
      storeSlug: "loja-b",
      salesChannelId: "sc_b",
      existingVariants: [
        {
          id: "var_2",
          sku: "CAM-001--ms-loja-b",
          metadata: { myshop_store_id: "store_b", myshop_sku: "CAM-001" },
          salesChannelIds: ["sc_b"],
        },
      ],
    })
    assert.equal(res.ok, false)
  })

  it("masks scoped SKUs across products and variants payloads", () => {
    const payload = {
      products: [
        {
          id: "prod_1",
          variants: [
            {
              id: "v1",
              sku: "SKU-10--ms-loja-b",
              metadata: { myshop_sku: "SKU-10" },
            },
            {
              id: "v2",
              sku: "SKU-20--ms-loja-b",
            },
          ],
        },
      ],
      variants: [{ id: "v3", sku: "SKU-30--ms-loja-c" }],
    }
    maskProductSkusInPayload(payload)
    assert.equal(payload.products[0].variants[0].sku, "SKU-10")
    assert.equal(payload.products[0].variants[1].sku, "SKU-20")
    assert.equal(payload.variants[0].sku, "SKU-30")
  })
})

describe("taxonomy isolation", () => {
  it("enforces explicit metadata ownership and fails closed on orphans", () => {
    const storeProducts = new Set(["p1", "p2"])
    assert.equal(
      isTaxonomyOwnedByStore(
        { id: "t1", metadata: { myshop_store_id: "store_a" } },
        "store_a",
        storeProducts
      ),
      true
    )
    assert.equal(
      isTaxonomyOwnedByStore(
        { id: "t2", metadata: { myshop_store_id: "store_b" }, products: [{ id: "p1" }] },
        "store_a",
        storeProducts
      ),
      false
    )
    assert.equal(
      isTaxonomyOwnedByStore(
        { id: "t3", products: [{ id: "p1" }] },
        "store_a",
        storeProducts
      ),
      true
    )
    assert.equal(
      isTaxonomyOwnedByStore(
        { id: "t4", products: [{ id: "p1" }, { id: "p_other" }] },
        "store_a",
        storeProducts
      ),
      false
    )
    assert.equal(
      isTaxonomyOwnedByStore({ id: "t5", products: [] }, "store_a", storeProducts),
      false
    )
  })

  it("stamps store metadata without allowing spoofed overrides", () => {
    const body: Record<string, unknown> = {
      title: "Verao",
      metadata: { myshop_store_id: "spoofed", custom: "ok" },
    }
    stampStoreMetadata(body, { id: "store_real", slug: "real" })
    assert.deepEqual(body.metadata, {
      myshop_store_id: "store_real",
      myshop_store_slug: "real",
      custom: "ok",
    })
  })

  it("scopes colliding collection/category handles to store slug", () => {
    const handle = pickUniqueTaxonomyHandle({
      label: "Nova Coleção",
      storeSlug: "loja-b",
      existingHandles: ["nova-colecao"],
    })
    assert.equal(handle, "nova-colecao-loja-b")
  })

  it("isolates colliding tag/type values across stores and masks internal suffix", () => {
    const first = resolveUniqueTaxonomyValue({
      desiredValue: "Novo",
      storeId: "store_a",
      storeSlug: "loja-a",
      existingRows: [],
    })
    assert.equal(first.ok, true)
    if (first.ok) {
      assert.equal(first.dbValue, "Novo")
      assert.equal(first.scoped, false)
    }

    const sameStoreDup = resolveUniqueTaxonomyValue({
      desiredValue: "Novo",
      storeId: "store_a",
      storeSlug: "loja-a",
      existingRows: [{ id: "tag_1", value: "Novo", metadata: { myshop_store_id: "store_a" } }],
    })
    assert.equal(sameStoreDup.ok, false)

    const otherStore = resolveUniqueTaxonomyValue({
      desiredValue: "Novo",
      storeId: "store_b",
      storeSlug: "loja-b",
      existingRows: [{ id: "tag_1", value: "Novo", metadata: { myshop_store_id: "store_a" } }],
    })
    assert.equal(otherStore.ok, true)
    if (otherStore.ok) {
      assert.equal(otherStore.dbValue, "Novo--ms-loja-b")
      assert.equal(otherStore.displayValue, "Novo")
      assert.equal(getDisplayTaxonomyValue(otherStore.dbValue), "Novo")
    }

    const payload = {
      product_tags: [
        { id: "tag_2", value: "Novo--ms-loja-b", metadata: { myshop_value: "Novo" } },
      ],
      product_type: { id: "type_2", value: "Roupa--ms-loja-b" },
    }
    maskTaxonomyValuesInPayload(payload)
    assert.equal(payload.product_tags[0].value, "Novo")
    assert.equal(payload.product_type.value, "Roupa")
  })
})

describe("store deletion cleanup selection", () => {
  it("selects only exclusive store products and taxonomies", () => {
    const products = [
      { id: "p_a_meta", metadata: { myshop_store_id: "store_a" }, sales_channels: [{ id: "sc_a" }] },
      { id: "p_a_chan", sales_channels: [{ id: "sc_a" }] },
      { id: "p_shared", sales_channels: [{ id: "sc_a" }, { id: "sc_b" }] },
      { id: "p_b", metadata: { myshop_store_id: "store_b" }, sales_channels: [{ id: "sc_b" }] },
    ]
    const productIds = selectExclusiveStoreProductIds(products, "store_a", "sc_a")
    assert.deepEqual(productIds.sort(), ["p_a_chan", "p_a_meta"])

    const exclusiveSet = new Set(productIds)
    const taxonomies = [
      { id: "tx_a_meta", metadata: { myshop_store_id: "store_a" }, products: [] },
      { id: "tx_a_legacy", products: [{ id: "p_a_meta" }] },
      { id: "tx_shared", products: [{ id: "p_a_meta" }, { id: "p_b" }] },
      { id: "tx_orphan", products: [] },
      { id: "tx_b", metadata: { myshop_store_id: "store_b" }, products: [{ id: "p_a_meta" }] },
    ]
    const txIds = selectExclusiveStoreTaxonomyIds(taxonomies, "store_a", exclusiveSet)
    assert.deepEqual(txIds.sort(), ["tx_a_legacy", "tx_a_meta"])
  })
})

describe("tigris media safety and bucket fallback", () => {
  it("normalizes safe raster mime types and blocks active/video content", () => {
    assert.equal(resolveSafePublicImageMimeType("image/jpg", "a.jpg"), "image/jpeg")
    assert.equal(resolveSafePublicImageMimeType("image/png; charset=utf-8", "a.png"), "image/png")
    assert.equal(resolveSafePublicImageMimeType("application/octet-stream", "photo.webp"), "image/webp")
    assert.equal(resolveSafePublicImageMimeType(undefined, "banner.jpeg"), "image/jpeg")
    assert.equal(resolveSafePublicImageMimeType("image/svg+xml", "a.png"), null)
    assert.equal(resolveSafePublicImageMimeType("text/html", "a.jpg"), null)
    assert.equal(resolveSafePublicImageMimeType("video/mp4", "a.png"), null)
    assert.equal(resolveSafePublicImageMimeType("application/octet-stream", "evil.svg"), null)
  })

  it("orders and deduplicates candidate Tigris buckets", () => {
    assert.deepEqual(
      resolveTigrisCandidateBuckets({
        publicBucket: "pub-bucket",
        privateBucket: "priv-bucket",
        bucket: "pub-bucket",
        preferPublic: true,
      }),
      ["pub-bucket", "priv-bucket"]
    )
    assert.deepEqual(
      resolveTigrisCandidateBuckets({
        publicBucket: "pub-bucket",
        privateBucket: "priv-bucket",
        bucket: "fallback-bucket",
        preferPublic: false,
      }),
      ["priv-bucket", "pub-bucket", "fallback-bucket"]
    )
  })
})
