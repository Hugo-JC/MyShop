import assert from "node:assert/strict"
import test from "node:test"
import {
  buildThemeCacheControl,
  computeWeakEtag,
  matchesIfNoneMatch,
} from "../cache-headers"

test("computeWeakEtag produces deterministic weak ETags sensitive to theme revision changes", () => {
  const tagV1 = computeWeakEtag(["store_1", "obsidian-noir", 1, false, { a: 1 }])
  const tagV1Repeat = computeWeakEtag(["store_1", "obsidian-noir", 1, false, { a: 1 }])
  const tagV2 = computeWeakEtag(["store_1", "sky-blue", 2, false, { a: 1 }])

  assert.ok(tagV1.startsWith('W/"'))
  assert.equal(tagV1, tagV1Repeat)
  assert.notEqual(tagV1, tagV2)
})

test("buildThemeCacheControl distinguishes public revalidation vs private draft no-store", () => {
  assert.equal(
    buildThemeCacheControl(false),
    "public, max-age=0, must-revalidate"
  )
  assert.equal(buildThemeCacheControl(true), "private, no-store, max-age=0")
})

test("matchesIfNoneMatch handles weak tags, strong equivalents, lists, and wildcards", () => {
  const etag = 'W/"abc123def456"'
  assert.equal(matchesIfNoneMatch(etag, etag), true)
  assert.equal(matchesIfNoneMatch('"abc123def456"', etag), true)
  assert.equal(matchesIfNoneMatch(`"other", ${etag}`, etag), true)
  assert.equal(matchesIfNoneMatch("*", etag), true)
  assert.equal(matchesIfNoneMatch('"different"', etag), false)
  assert.equal(matchesIfNoneMatch(undefined, etag), false)
})
