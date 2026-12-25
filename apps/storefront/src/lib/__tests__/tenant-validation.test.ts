import assert from "node:assert/strict"
import test from "node:test"
import {
  RESERVED_STORE_SLUGS,
  findDuplicateStoreName,
  isReservedTenantSlug,
  normalizeTenantSlug,
  resolveTenantPath,
  slugifyStoreName,
  validateExplicitStoreSlug,
} from "../tenant"

test("storefront findDuplicateStoreName blocks case-insensitive duplicates", () => {
  const stores = [
    { id: "s1", name: "CapShop" },
    { id: "s2", name: "Flagship Store" },
  ]

  assert.equal(findDuplicateStoreName("capshop", stores)?.id, "s1")
  assert.equal(findDuplicateStoreName("CAPSHOP", stores)?.id, "s1")
  assert.equal(findDuplicateStoreName("CapShop", stores, "s1"), null)
  assert.equal(findDuplicateStoreName("Nova Loja", stores), null)
})

test("validateExplicitStoreSlug requires lowercase and suggests CapShop -> capshop", () => {
  const upperRes = validateExplicitStoreSlug("CapShop")
  assert.equal(upperRes.valid, false)
  if (!upperRes.valid) {
    assert.equal(upperRes.code, "uppercase_not_allowed")
    assert.equal(upperRes.suggested, "capshop")
  }

  assert.deepEqual(validateExplicitStoreSlug("capshop"), {
    valid: true,
    normalized: "capshop",
  })

  const reservedRes = validateExplicitStoreSlug("myshop")
  assert.equal(reservedRes.valid, false)
  if (!reservedRes.valid) {
    assert.equal(reservedRes.code, "reserved")
  }

  assert.equal(slugifyStoreName("CapShop"), "capshop")
})

test("resolveTenantPath canonicalizes lowercase store routes and marks unknown routes not-found", () => {
  const countries = new Set(["dk", "ao"])
  assert.deepEqual(resolveTenantPath(["CapShop", "dk"], countries, ["capshop"]), {
    kind: "tenant",
    tenantSlug: "capshop",
    countryCode: "dk",
    routeSegments: [],
  })
  assert.deepEqual(resolveTenantPath(["CapShop"], countries, []), {
    kind: "not-found",
    reason: "missing",
    requestedSlug: "capshop",
  })
})

test("every slug reserved by the shared rules list is rejected by the storefront", () => {
  const countries = new Set(["dk", "ao"])
  assert.ok(RESERVED_STORE_SLUGS.size > 50)

  for (const slug of RESERVED_STORE_SLUGS) {
    assert.equal(isReservedTenantSlug(slug), true)
    assert.equal(normalizeTenantSlug(slug), null)
    assert.equal(validateExplicitStoreSlug(slug).valid, false)
    assert.notEqual(
      resolveTenantPath([slug, "dk"], countries, [slug]).kind,
      "tenant"
    )
  }
})

test("slugifyStoreName shares the backend fallback rules for empty and reserved names", () => {
  assert.equal(slugifyStoreName(""), "loja-01")
  assert.equal(slugifyStoreName("MyShop"), "loja-myshop")
  assert.equal(validateExplicitStoreSlug("").valid, false)
})
