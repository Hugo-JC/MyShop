import assert from "node:assert/strict"
import test from "node:test"
import {
  getCachedTenantCheck,
  invalidateProxyCaches,
  isStaticAssetPath,
  setCachedTenantCheck,
  withProxySingleflight,
} from "../proxy-cache"

test("isStaticAssetPath skips real static files but keeps slugs with dots", () => {
  assert.equal(isStaticAssetPath("/images/hero.webp"), true)
  assert.equal(isStaticAssetPath("/_next/static/chunk.js"), true)
  assert.equal(isStaticAssetPath("/favicon.ico"), true)
  assert.equal(isStaticAssetPath("/minha-loja/ao/products/garrafa-1.5l"), false)
  assert.equal(isStaticAssetPath("/minha-loja/ao/collections/verao.2026"), false)
  assert.equal(isStaticAssetPath("/"), false)
})

test("proxy tenant cache supports TTL, ETag and scoped invalidation", () => {
  invalidateProxyCaches()
  const base = 1_000_000
  setCachedTenantCheck(
    "loja-a",
    { exists: true, defaultCountryCode: "ao", etag: 'W/"abc"' },
    base
  )
  setCachedTenantCheck("loja-b", { exists: true, defaultCountryCode: "ao" }, base)

  assert.deepEqual(getCachedTenantCheck("loja-a", base + 5000), {
    exists: true,
    defaultCountryCode: "ao",
    etag: 'W/"abc"',
  })

  const purged = invalidateProxyCaches({ storeSlug: "loja-a" })
  assert.equal(purged.purgedTenants, 1)
  assert.equal(getCachedTenantCheck("loja-a", base + 5000), null)
  assert.ok(getCachedTenantCheck("loja-b", base + 5000))
})

test("withProxySingleflight coalesces concurrent requests", async () => {
  let count = 0
  const loader = async () => {
    count += 1
    await new Promise((resolve) => setTimeout(resolve, 15))
    return "loja-a"
  }
  const [a, b, c] = await Promise.all([
    withProxySingleflight("t:a", loader),
    withProxySingleflight("t:a", loader),
    withProxySingleflight("t:a", loader),
  ])
  assert.equal(count, 1)
  assert.equal(a, "loja-a")
  assert.equal(b, "loja-a")
  assert.equal(c, "loja-a")
})
