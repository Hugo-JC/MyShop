import assert from "node:assert/strict"
import test from "node:test"
import { SEARCH_PRICE_CURRENCIES, priceAttribute } from "../search-currencies"
import {
  isAppyPayGpoProvider,
  isAppyPayProvider,
  isAppyPayRefProvider,
  normalizeAngolaMsisdn,
} from "../util/appypay"

test("SEARCH_PRICE_CURRENCIES includes AOA first alongside EUR and USD", () => {
  assert.deepEqual(SEARCH_PRICE_CURRENCIES, ["aoa", "eur", "usd"])
  assert.equal(priceAttribute("min_price", "aoa"), "min_price_aoa")
  assert.equal(priceAttribute("min_price", "AOA"), "min_price_aoa")
  assert.equal(priceAttribute("min_price", "jpy"), "min_price_aoa")
})

test("AppyPay storefront provider matchers recognize GPO and Reference IDs", () => {
  assert.equal(isAppyPayGpoProvider("pp_appypay-gpo_appypay"), true)
  assert.equal(isAppyPayGpoProvider("pp_appypay_appypay-gpo"), true)
  assert.equal(isAppyPayRefProvider("pp_appypay-ref_appypay"), true)
  assert.equal(isAppyPayRefProvider("pp_appypay_appypay-ref"), true)
  assert.equal(isAppyPayProvider("pp_appypay-gpo_appypay"), true)
  assert.equal(isAppyPayProvider("pp_system_default"), false)
})

test("normalizeAngolaMsisdn validates Angola mobile numbers accurately", () => {
  const valid = normalizeAngolaMsisdn("+244 923 456 789")
  assert.equal(valid.valid, true)
  assert.equal(valid.local9, "923456789")
  assert.equal(valid.formatted, "923 456 789")

  const invalid = normalizeAngolaMsisdn("823456789")
  assert.equal(invalid.valid, false)
  assert.ok(invalid.error)
})
