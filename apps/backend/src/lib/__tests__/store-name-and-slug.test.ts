import assert from "node:assert/strict"
import test from "node:test"
import {
  findDuplicateStoreName,
  normalizeStoreNameKey,
  slugifyStoreName,
  validateStoreSlug,
} from "../tenant-slug"

test("normalizeStoreNameKey collapses whitespace and lowercases display names", () => {
  assert.equal(normalizeStoreNameKey("  CapShop  "), "capshop")
  assert.equal(normalizeStoreNameKey("Cap   Shop"), "cap shop")
  assert.equal(normalizeStoreNameKey("AURORA COVE"), "aurora cove")
})

test("findDuplicateStoreName blocks duplicates across casing and spacing", () => {
  const existing = [
    { id: "store_1", name: "CapShop" },
    { id: "store_2", name: "Aurora Cove" },
  ]

  assert.equal(findDuplicateStoreName("capshop", existing)?.id, "store_1")
  assert.equal(findDuplicateStoreName("  CAPSHOP ", existing)?.id, "store_1")
  assert.equal(findDuplicateStoreName("aurora   cove", existing)?.id, "store_2")
  assert.equal(findDuplicateStoreName("CapShop", existing, "store_1"), null)
  assert.equal(findDuplicateStoreName("Cap Shop", existing), null)
})

test("validateStoreSlug rejects uppercase in strictLowercase mode while allowing lowercase lookup", () => {
  const strictUpper = validateStoreSlug("CapShop", { strictLowercase: true })
  assert.equal(strictUpper.valid, false)
  if (!strictUpper.valid) {
    assert.equal(strictUpper.code, "uppercase_not_allowed")
    assert.match(strictUpper.reason, /CapShop/)
    assert.match(strictUpper.reason, /capshop/)
  }

  const lookupUpper = validateStoreSlug("CapShop")
  assert.deepEqual(lookupUpper, { valid: true, normalized: "capshop" })

  const strictValid = validateStoreSlug("capshop", { strictLowercase: true })
  assert.deepEqual(strictValid, { valid: true, normalized: "capshop" })
})

test("slugifyStoreName converts mixed-case names like CapShop into lowercase slugs", () => {
  assert.equal(slugifyStoreName("CapShop"), "capshop")
  assert.equal(slugifyStoreName("Mar Azul Studio"), "mar-azul-studio")
  assert.equal(slugifyStoreName("MyShop"), "loja-myshop")
})
