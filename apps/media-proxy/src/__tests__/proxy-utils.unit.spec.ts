import assert from "node:assert/strict"
import test from "node:test"
import {
  buildB2ObjectUrl,
  CORS_HEADERS,
  IMMUTABLE_CACHE_CONTROL,
  isAllowedImageContentType,
  normalizeB2Endpoint,
  sanitizeImageResponseHeaders,
  validateProxyObjectPath,
} from "../proxy-utils"

test("validateProxyObjectPath accepts valid /myshop/ tenant object paths", () => {
  const res = validateProxyObjectPath("/myshop/loja-a/products/1700000-abcd1234-tenis.webp")
  assert.equal(res.ok, true)
  if (res.ok) {
    assert.equal(res.key, "myshop/loja-a/products/1700000-abcd1234-tenis.webp")
  }
})

test("validateProxyObjectPath rejects traversal, encoded separators, null bytes, and invalid prefixes", () => {
  const badCases: Array<{ path: string; expectedStatus: 400 | 403 }> = [
    { path: "", expectedStatus: 400 },
    { path: "/other/loja/products/a.webp", expectedStatus: 403 },
    { path: "/myshop/../secret.txt", expectedStatus: 400 },
    { path: "/myshop/loja-a/%2e%2e/secret.webp", expectedStatus: 400 },
    { path: "/myshop/loja-a%2fproducts/a.webp", expectedStatus: 400 },
    { path: "/myshop/loja-a%5cproducts/a.webp", expectedStatus: 400 },
    { path: "/myshop/loja-a/products/a.webp\0.png", expectedStatus: 400 },
    { path: "/myshop/loja-a//products/a.webp", expectedStatus: 400 },
    { path: "/myshop/loja-a/short.webp", expectedStatus: 400 },
    { path: "/myshop/loja-a/products/bad space.webp", expectedStatus: 400 },
    { path: "/myshop/loja-a/products/%00.webp", expectedStatus: 400 },
  ]

  for (const item of badCases) {
    const res = validateProxyObjectPath(item.path)
    assert.equal(res.ok, false, `expected failure for ${item.path}`)
    if (!res.ok) {
      assert.equal(res.status, item.expectedStatus, `unexpected status for ${item.path}`)
    }
  }
})

test("normalizeB2Endpoint rejects marketing host and formats regional S3 endpoint", () => {
  assert.equal(
    normalizeB2Endpoint("https://backblazeb2.com", "us-west-004"),
    "https://s3.us-west-004.backblazeb2.com"
  )
  assert.equal(
    normalizeB2Endpoint("https://www.backblazeb2.com/", "eu-central-003"),
    "https://s3.eu-central-003.backblazeb2.com"
  )
  assert.equal(
    normalizeB2Endpoint(undefined, "us-west-004"),
    "https://s3.us-west-004.backblazeb2.com"
  )
  assert.equal(
    normalizeB2Endpoint("https://s3.eu-central-003.backblazeb2.com/", "us-west-004"),
    "https://s3.eu-central-003.backblazeb2.com"
  )
})

test("buildB2ObjectUrl builds path-style S3 URL cleanly", () => {
  const url = buildB2ObjectUrl({
    endpoint: "https://s3.us-west-004.backblazeb2.com/",
    region: "us-west-004",
    bucket: "myshop-media-prod",
    key: "myshop/loja-a/products/foto-1.webp",
  })
  assert.equal(
    url,
    "https://s3.us-west-004.backblazeb2.com/myshop-media-prod/myshop/loja-a/products/foto-1.webp"
  )
})

test("isAllowedImageContentType strictly allows webp, jpeg, and png only", () => {
  assert.equal(isAllowedImageContentType("image/webp"), true)
  assert.equal(isAllowedImageContentType("image/jpeg; charset=utf-8"), true)
  assert.equal(isAllowedImageContentType("IMAGE/PNG"), true)
  assert.equal(isAllowedImageContentType("image/svg+xml"), false)
  assert.equal(isAllowedImageContentType("video/mp4"), false)
  assert.equal(isAllowedImageContentType("text/html"), false)
  assert.equal(isAllowedImageContentType("application/octet-stream"), false)
  assert.equal(isAllowedImageContentType(null), false)
})

test("sanitizeImageResponseHeaders strips private upstream headers and enforces security/CORS/cache", () => {
  const source = new Headers({
    "Content-Type": "image/webp",
    "Content-Length": "12345",
    ETag: "\"abc123\"",
    "x-amz-request-id": "secret-req",
    "x-amz-id-2": "secret-id-2",
    "x-bz-file-id": "bz-secret",
    "Set-Cookie": "sid=leak",
    Server: "Backblaze",
    "X-Powered-By": "B2",
    "Cache-Control": "private, max-age=0",
    Expires: "Thu, 01 Jan 1970 00:00:00 GMT",
  })

  const sanitized = sanitizeImageResponseHeaders(source)
  assert.equal(sanitized.get("Content-Type"), "image/webp")
  assert.equal(sanitized.get("Content-Length"), "12345")
  assert.equal(sanitized.get("ETag"), "\"abc123\"")
  assert.equal(sanitized.get("x-amz-request-id"), null)
  assert.equal(sanitized.get("x-amz-id-2"), null)
  assert.equal(sanitized.get("x-bz-file-id"), null)
  assert.equal(sanitized.get("Set-Cookie"), null)
  assert.equal(sanitized.get("Server"), null)
  assert.equal(sanitized.get("X-Powered-By"), null)
  assert.equal(sanitized.get("Expires"), null)
  assert.equal(sanitized.get("Cache-Control"), IMMUTABLE_CACHE_CONTROL)
  assert.equal(sanitized.get("X-Content-Type-Options"), "nosniff")
  assert.equal(sanitized.get("Access-Control-Allow-Origin"), CORS_HEADERS["Access-Control-Allow-Origin"])
})
