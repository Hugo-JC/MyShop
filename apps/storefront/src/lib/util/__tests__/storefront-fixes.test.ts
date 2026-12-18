import assert from "node:assert/strict"
import test from "node:test"
import { isJwtExpired } from "../jwt"
import { buildNavLinkKey, createNextUniqueNavLink } from "../nav-links"

function makeTestJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
    "base64url"
  )
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url")
  return `${header}.${body}.sig`
}

test("isJwtExpired accurately distinguishes expired and valid JWT tokens", () => {
  const nowMs = 1_700_000_000_000
  const expired = makeTestJwt({ sub: "cus_1", exp: 1_699_999_900 })
  const valid = makeTestJwt({ sub: "cus_1", exp: 1_700_000_900 })
  const noExp = makeTestJwt({ sub: "cus_1" })

  assert.equal(isJwtExpired(expired, nowMs), true)
  assert.equal(isJwtExpired(valid, nowMs), false)
  assert.equal(isJwtExpired(noExp, nowMs), false)
  assert.equal(isJwtExpired("opaque-non-jwt-token", nowMs), false)
  assert.equal(isJwtExpired("", nowMs), false)
  assert.equal(isJwtExpired(null, nowMs), false)
})

test("buildNavLinkKey produces unique keys even for duplicate labels and hrefs", () => {
  const link = { label: "Coleção", href: "/mystore" }
  assert.notEqual(buildNavLinkKey(link, 3), buildNavLinkKey(link, 4))
  assert.equal(buildNavLinkKey(link, 3), "Coleção-/mystore-3")
})

test("createNextUniqueNavLink generates sequential non-colliding labels", () => {
  const initial = [{ label: "MyStore", href: "/mystore" }]
  const first = createNextUniqueNavLink(initial)
  const second = createNextUniqueNavLink([...initial, first])
  assert.deepEqual(first, { label: "Coleção", href: "/mystore" })
  assert.deepEqual(second, { label: "Coleção 2", href: "/mystore" })
})
