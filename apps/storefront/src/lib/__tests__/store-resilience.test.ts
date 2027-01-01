import assert from "node:assert/strict"
import test from "node:test"
import {
  getCachedTenantCheck,
  invalidateProxyCaches,
  setCachedTenantCheck,
  STORE_LOOKUP_TTL_OK_MS,
} from "../proxy-cache"
import {
  classifyStoreResolutionError,
  StoreNotFoundError,
  StoreTransientError,
} from "../store-errors"
import { DEFAULT_SECTIONS } from "../theme-engine/contracts"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "../theme-engine/themes/obsidian-noir"
import { validateMindshopTheme } from "../theme-engine/validator"
import { STOREFRONT_MARKETPLACE_CATALOG } from "../theme-marketplace"

test("proxy-cache stores, expires, and purges tenant lookups per store slug", () => {
  invalidateProxyCaches({ purgeRegions: true })

  setCachedTenantCheck(
    "CapShop",
    { exists: true, defaultCountryCode: "ao" },
    1_000
  )
  assert.deepEqual(getCachedTenantCheck("capshop", 5_000), {
    exists: true,
    defaultCountryCode: "ao",
  })
  // Expires after STORE_LOOKUP_TTL_OK_MS
  assert.equal(getCachedTenantCheck("capshop", 1_000 + STORE_LOOKUP_TTL_OK_MS), null)

  setCachedTenantCheck(
    "aurora-cove",
    { exists: true, defaultCountryCode: "dk" },
    20_000
  )
  const purged = invalidateProxyCaches({ storeSlug: "aurora-cove" })
  assert.equal(purged.purgedTenants, 1)
  assert.equal(getCachedTenantCheck("aurora-cove", 21_000), null)
})

test("classifyStoreResolutionError distinguishes 404/403 from 429/5xx transient outages", () => {
  assert.equal(
    classifyStoreResolutionError(new StoreNotFoundError("not found", 404)),
    "not_found"
  )
  assert.equal(
    classifyStoreResolutionError(
      new StoreNotFoundError("suspensa", 403, "suspended")
    ),
    "suspended"
  )
  assert.equal(
    classifyStoreResolutionError(
      new StoreTransientError("too many requests", 429, "rate_limited")
    ),
    "rate_limited"
  )
  assert.equal(classifyStoreResolutionError({ status: 429 }), "rate_limited")
  assert.equal(classifyStoreResolutionError({ status: 503 }), "transient")
  assert.equal(
    classifyStoreResolutionError(new Error("fetch failed: ECONNREFUSED")),
    "transient"
  )
  assert.equal(
    classifyStoreResolutionError({ status: 404, message: "Loja nao encontrada" }),
    "not_found"
  )
})

test("storefront validator accepts optional announcement and hero badges and blocks unsafe markup", () => {
  const validWithBadges = validateMindshopTheme(
    {
      ...OBSIDIAN_NOIR_DEFAULT_SETTINGS,
      announcement: {
        ...OBSIDIAN_NOIR_DEFAULT_SETTINGS.announcement,
        badge: "Envio Angola",
      },
      hero: {
        ...OBSIDIAN_NOIR_DEFAULT_SETTINGS.hero,
        badge: "Colecao Oficial",
      },
    },
    DEFAULT_SECTIONS
  )
  assert.equal(validWithBadges.valid, true)

  const invalidBadge = validateMindshopTheme(
    {
      ...OBSIDIAN_NOIR_DEFAULT_SETTINGS,
      hero: {
        ...OBSIDIAN_NOIR_DEFAULT_SETTINGS.hero,
        badge: "<script>alert(1)</script>",
      },
    },
    DEFAULT_SECTIONS
  )
  assert.equal(invalidBadge.valid, false)

  assert.equal(
    STOREFRONT_MARKETPLACE_CATALOG.every(
      (item) => item.creator_name === "Hugo J.S Capolo" && item.price_aoa === 0
    ),
    true
  )
})
