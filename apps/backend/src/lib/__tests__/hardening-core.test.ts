import assert from "node:assert/strict"
import test from "node:test"
import {
  bumpStoreCatalogVersion,
  getOrLoadCachedJson,
  getStoreCatalogVersion,
  resetCacheForTests,
  setCachedJson,
} from "../cache"
import { CircuitBreaker, withSingleflight } from "../circuit-breaker"
import {
  dedupeImageUrls,
  pickUniqueStoreHandle,
  slugifyProductHandle,
} from "../product-handle"
import {
  acquireSseConnectionSlot,
  getStoreEventsSince,
  publishStoreEvent,
  resetRealtimeEventsForTests,
} from "../realtime-events"

test("slugifyProductHandle strips accents and unsafe chars", () => {
  assert.equal(slugifyProductHandle("Café Especial 250g!"), "cafe-especial-250g")
  assert.equal(slugifyProductHandle("  ---  "), "")
})

test("pickUniqueStoreHandle scopes collisions by store slug", () => {
  const existing = ["tenis-preto", "tenis-preto-minha-loja"]
  assert.equal(
    pickUniqueStoreHandle({
      title: "Ténis Preto",
      storeSlug: "minha-loja",
      existingHandles: existing,
    }),
    "tenis-preto-minha-loja-2"
  )
  assert.equal(
    pickUniqueStoreHandle({
      title: "Ténis Preto",
      storeSlug: "outra-loja",
      existingHandles: existing,
    }),
    "tenis-preto-outra-loja"
  )
  assert.equal(
    pickUniqueStoreHandle({
      title: "Camisa Linho",
      storeSlug: "minha-loja",
      existingHandles: existing,
    }),
    "camisa-linho"
  )
})

test("dedupeImageUrls preserves order and strips duplicates and hashes", () => {
  assert.deepEqual(
    dedupeImageUrls([
      " https://cdn.example.com/a.webp ",
      "https://cdn.example.com/a.webp#hash",
      "",
      null,
      "https://cdn.example.com/b.webp",
      "https://cdn.example.com/a.webp",
    ]),
    ["https://cdn.example.com/a.webp", "https://cdn.example.com/b.webp"]
  )
})

test("CircuitBreaker transitions closed -> open -> half-open -> closed", () => {
  const breaker = new CircuitBreaker({
    name: "test-ext",
    failureThreshold: 2,
    cooldownMs: 5000,
  })
  assert.equal(breaker.canAttempt(1000), true)
  breaker.recordFailure(1000)
  assert.equal(breaker.getSnapshot(1000).state, "closed")
  breaker.recordFailure(1200)
  assert.equal(breaker.getSnapshot(1200).state, "open")
  assert.equal(breaker.canAttempt(2000), false)
  assert.equal(breaker.canAttempt(6200), true)
  assert.equal(breaker.getSnapshot(6200).state, "half-open")
  breaker.recordSuccess()
  assert.equal(breaker.getSnapshot(6300).state, "closed")
})

test("withSingleflight coalesces concurrent identical calls", async () => {
  let runs = 0
  const loader = async () => {
    runs += 1
    await new Promise((resolve) => setTimeout(resolve, 25))
    return { value: 42 }
  }
  const results = await Promise.all([
    withSingleflight("sf:key", loader),
    withSingleflight("sf:key", loader),
    withSingleflight("sf:key", loader),
  ])
  assert.equal(runs, 1)
  assert.deepEqual(results, [{ value: 42 }, { value: 42 }, { value: 42 }])
})

test("store catalog cache versions stay isolated per store", async () => {
  resetCacheForTests()
  const vA1 = await getStoreCatalogVersion("store_a")
  const vB1 = await getStoreCatalogVersion("store_b")
  assert.equal(vA1, 1)
  assert.equal(vB1, 1)

  const vA2 = await bumpStoreCatalogVersion("store_a")
  assert.equal(vA2, 2)
  assert.equal(await getStoreCatalogVersion("store_b"), 1)
})

test("cache enforces 64KB entry budget and singleflight misses", async () => {
  resetCacheForTests()
  const oversized = "x".repeat(70_000)
  const storedOversized = await setCachedJson("ms:test:big", { data: oversized }, 60)
  assert.equal(storedOversized, false)

  let calls = 0
  const [r1, r2] = await Promise.all([
    getOrLoadCachedJson("ms:test:sf", 60, async () => {
      calls += 1
      await new Promise((resolve) => setTimeout(resolve, 15))
      return { ok: true }
    }),
    getOrLoadCachedJson("ms:test:sf", 60, async () => {
      calls += 1
      await new Promise((resolve) => setTimeout(resolve, 15))
      return { ok: true }
    }),
  ])
  assert.equal(calls, 1)
  assert.equal(r1.value.ok, true)
  assert.equal(r2.value.ok, true)
})

test("realtime-events replays missed events via Last-Event-ID and caps slots", () => {
  resetRealtimeEventsForTests()
  const e1 = publishStoreEvent({ storeId: "s1", type: "product.created", entityId: "p1" })!
  const e2 = publishStoreEvent({ storeId: "s1", type: "product.updated", entityId: "p1" })!
  const e3 = publishStoreEvent({ storeId: "s1", type: "inventory.updated", entityId: "p1" })!
  publishStoreEvent({ storeId: "s2", type: "order.placed", entityId: "o1" })

  const replayed = getStoreEventsSince("s1", e1.id)
  assert.deepEqual(
    replayed.map((e) => e.id),
    [e2.id, e3.id]
  )
  assert.deepEqual(getStoreEventsSince("s1", "unknown-id"), [])
  assert.deepEqual(getStoreEventsSince("s1", e3.id), [])

  const releases: Array<() => void> = []
  for (let i = 0; i < 8; i += 1) {
    const rel = acquireSseConnectionSlot("s1", "u1")
    assert.ok(rel, `slot ${i} should succeed`)
    releases.push(rel)
  }
  assert.equal(acquireSseConnectionSlot("s1", "u1"), null)
  // Double-releasing must be idempotent
  releases[0]()
  releases[0]()
  assert.ok(acquireSseConnectionSlot("s1", "u1"))
})
