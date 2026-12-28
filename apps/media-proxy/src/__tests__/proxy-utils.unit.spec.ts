import assert from "node:assert/strict"
import test from "node:test"
import {
  buildTigrisObjectUrl,
  isAllowedPrivateContentType,
  normalizeTigrisEndpoint,
  sanitizePrivateResponseHeaders,
  validateProxyObjectPath,
} from "../proxy-utils"

test("validateProxyObjectPath accepts valid /myshop/ tenant object paths and blocks traversal", () => {
  const ok = validateProxyObjectPath("/myshop/store_a/invoices/fatura-1.pdf")
  assert.deepEqual(ok, {
    ok: true,
    key: "myshop/store_a/invoices/fatura-1.pdf",
  })

  assert.equal(validateProxyObjectPath("/other/store_a/invoices/a.pdf").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/../store_b/a.pdf").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/%2e%2e/store_b/a.pdf").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/a.pdf").ok, false)
})

test("normalizeTigrisEndpoint and buildTigrisObjectUrl generate canonical virtual-hosted URLs", () => {
  assert.equal(normalizeTigrisEndpoint(undefined), "https://t3.storage.dev")
  assert.equal(normalizeTigrisEndpoint("http://insecure.example.com"), "https://t3.storage.dev")
  assert.equal(
    normalizeTigrisEndpoint("https://fly.storage.tigris.dev/"),
    "https://fly.storage.tigris.dev"
  )
  assert.equal(
    buildTigrisObjectUrl({
      endpoint: "https://t3.storage.dev",
      bucket: "myshop-private",
      key: "myshop/loja-a/invoices/fatura 1.pdf",
    }),
    "https://myshop-private.t3.storage.dev/myshop/loja-a/invoices/fatura%201.pdf"
  )
})

test("isAllowedPrivateContentType allows images and PDF only", () => {
  assert.equal(isAllowedPrivateContentType("application/pdf"), true)
  assert.equal(isAllowedPrivateContentType("image/webp; charset=binary"), true)
  assert.equal(isAllowedPrivateContentType("image/svg+xml"), false)
  assert.equal(isAllowedPrivateContentType("text/html"), false)
})

test("sanitizePrivateResponseHeaders enforces private no-store cache and strips upstream secrets", () => {
  const clean = sanitizePrivateResponseHeaders(
    new Headers({
      "Content-Type": "application/pdf",
      "X-Amz-Request-Id": "secret-id",
      "Set-Cookie": "sid=abc",
      "Cache-Control": "public, max-age=99999",
    })
  )
  assert.equal(clean.get("Cache-Control"), "private, no-store")
  assert.equal(clean.get("X-Content-Type-Options"), "nosniff")
  assert.equal(clean.get("X-Amz-Request-Id"), null)
  assert.equal(clean.get("Set-Cookie"), null)
})
