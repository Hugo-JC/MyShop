import assert from "node:assert/strict"
import test from "node:test"
import {
  checkRequestRateLimit,
  getRequestClientIp,
  getRequestRateLimitBucketCount,
  resetRequestRateLimits,
} from "../request-rate-limit"
import { parseTenantDirectoryPayload } from "../tenant-directory"
import { parseTenantHeaderValue, resolveRequestHost } from "../tenant-header"

const requestWithHeaders = (headers: Record<string, string>) =>
  new Request("https://shop.example/api", { headers })

test("parseTenantHeaderValue validates header values strictly", () => {
  assert.deepEqual(parseTenantHeaderValue(null), { kind: "absent" })
  assert.deepEqual(parseTenantHeaderValue(""), { kind: "invalid" })
  assert.deepEqual(parseTenantHeaderValue("Aurora-Cove"), {
    kind: "tenant",
    slug: "aurora-cove",
  })
  assert.deepEqual(parseTenantHeaderValue("checkout"), { kind: "invalid" })
  assert.deepEqual(parseTenantHeaderValue("bad slug!"), { kind: "invalid" })
  assert.deepEqual(parseTenantHeaderValue("x"), { kind: "invalid" })
})

test("resolveRequestHost prefers the forwarded host and strips the port", () => {
  assert.equal(
    resolveRequestHost(requestWithHeaders({ host: "shop.example:3000" })),
    "shop.example"
  )
  assert.equal(
    resolveRequestHost(
      requestWithHeaders({
        host: "backend:9000",
        "x-forwarded-host": "Loja.Example, proxy",
      })
    ),
    "loja.example"
  )
  assert.equal(resolveRequestHost(requestWithHeaders({})), null)
})

test("parseTenantDirectoryPayload keeps valid unique slugs and normalizes countries", () => {
  const directory = parseTenantDirectoryPayload({
    stores: [
      { slug: "Aurora-Cove", default_country_code: "AO" },
      { slug: "aurora-cove", default_country_code: "dk" },
      { slug: "checkout", default_country_code: "dk" },
      { slug: "flagship-store", default_country_code: "nope" },
    ],
  })

  assert.deepEqual(Array.from(directory.entries()), [
    ["aurora-cove", { defaultCountryCode: "ao" }],
    ["flagship-store", { defaultCountryCode: "dk" }],
  ])
  assert.equal(parseTenantDirectoryPayload(null).size, 0)
})

test("checkRequestRateLimit limits per scope and IP and resets after the window", () => {
  resetRequestRateLimits()
  const request = requestWithHeaders({
    "x-forwarded-for": "203.0.113.7, 10.0.0.1",
  })
  const other = requestWithHeaders({ "x-forwarded-for": "203.0.113.8" })
  const options = { scope: "test", max: 2, windowMs: 1_000 }

  assert.equal(getRequestClientIp(request), "203.0.113.7")
  assert.equal(checkRequestRateLimit(request, options, 0).allowed, true)
  assert.equal(checkRequestRateLimit(request, options, 100).allowed, true)

  const third = checkRequestRateLimit(request, options, 200)
  assert.equal(third.allowed, false)
  assert.equal(third.remaining, 0)
  assert.equal(third.retryAfterSeconds, 1)

  assert.equal(checkRequestRateLimit(other, options, 200).allowed, true)
  assert.equal(checkRequestRateLimit(request, options, 1_001).allowed, true)
  resetRequestRateLimits()
})

test("checkRequestRateLimit keeps the bucket table bounded under address rotation", () => {
  resetRequestRateLimits()
  const options = { scope: "rotation", max: 5, windowMs: 60_000 }

  for (let index = 0; index < 10_050; index += 1) {
    checkRequestRateLimit(
      requestWithHeaders({ "x-forwarded-for": `198.51.100.${index}` }),
      options,
      1_000
    )
  }

  assert.equal(getRequestRateLimitBucketCount(), 10_000)
  resetRequestRateLimits()
})
