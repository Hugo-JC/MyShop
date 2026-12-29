import assert from "node:assert/strict"
import test from "node:test"
import {
  buildTenantCacheKey,
  clampCacheTtl,
  DEFAULT_CACHE_TTL_SECONDS,
  isValidUpstashRestUrl,
  MAX_CACHE_TTL_SECONDS,
  MAX_UPSTASH_VALUE_BYTES,
  MIN_CACHE_TTL_SECONDS,
  serializeWithinBudget,
} from "../redis-utils"

test("isValidUpstashRestUrl enforces HTTPS without embedded credentials", () => {
  assert.equal(isValidUpstashRestUrl("https://myshop-upstash.upstash.io"), true)
  assert.equal(isValidUpstashRestUrl("http://myshop-upstash.upstash.io"), false)
  assert.equal(isValidUpstashRestUrl("https://user:pass@myshop.upstash.io"), false)
  assert.equal(isValidUpstashRestUrl(""), false)
  assert.equal(isValidUpstashRestUrl(undefined), false)
})

test("clampCacheTtl always enforces bounded ephemeral TTLs for 250 MB budget", () => {
  assert.equal(clampCacheTtl(undefined), DEFAULT_CACHE_TTL_SECONDS)
  assert.equal(clampCacheTtl(1), MIN_CACHE_TTL_SECONDS)
  assert.equal(clampCacheTtl(999999), MAX_CACHE_TTL_SECONDS)
  assert.equal(clampCacheTtl(120), 120)
})

test("buildTenantCacheKey isolates tenants with compact sanitized prefixes", () => {
  assert.equal(
    buildTenantCacheKey("Loja Alpha", "Theme", "active version"),
    "ms:loja-alpha:theme:active-version"
  )
  assert.notEqual(
    buildTenantCacheKey("loja-a", "cfg", "home"),
    buildTenantCacheKey("loja-b", "cfg", "home")
  )
})

test("serializeWithinBudget blocks oversized payloads from filling 250 MB quota", () => {
  assert.equal(serializeWithinBudget({ ok: true }), '{"ok":true}')
  const huge = { data: "x".repeat(MAX_UPSTASH_VALUE_BYTES + 100) }
  assert.equal(serializeWithinBudget(huge), null)
})
