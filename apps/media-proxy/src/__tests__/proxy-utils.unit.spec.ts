import assert from "node:assert/strict"
import test from "node:test"
import {
  buildTigrisObjectUrl,
  IMMUTABLE_CACHE_CONTROL,
  isAllowedPublicImageContentType,
  normalizeTigrisEndpoint,
  resolveSafePublicImageMimeType,
  sanitizePublicImageHeaders,
  validateProxyObjectPath,
} from "../proxy-utils"

test("validateProxyObjectPath allows public catalog folders and blocks private folders and traversal", () => {
  for (const folder of ["products", "brand", "hero", "editorial", "themes"]) {
    const ok = validateProxyObjectPath(`/myshop/store_a/${folder}/foto-1.webp`)
    assert.deepEqual(ok, {
      ok: true,
      key: `myshop/store_a/${folder}/foto-1.webp`,
      storeId: "store_a",
      folder,
      filename: "foto-1.webp",
    })
  }

  for (const privateFolder of ["invoices", "digital", "documents", "unknown"]) {
    const blocked = validateProxyObjectPath(`/myshop/store_a/${privateFolder}/doc.pdf`)
    assert.equal(blocked.ok, false)
    if (!blocked.ok) {
      assert.equal(blocked.status, 403)
    }
  }

  const nestedProduct = validateProxyObjectPath(
    "/myshop/store_a/products/prod_123/camisola-a1b2c3d4.webp"
  )
  assert.deepEqual(nestedProduct, {
    ok: true,
    key: "myshop/store_a/products/prod_123/camisola-a1b2c3d4.webp",
    storeId: "store_a",
    folder: "products",
    entityId: "prod_123",
    filename: "camisola-a1b2c3d4.webp",
  })

  const nestedStaging = validateProxyObjectPath(
    "/myshop/store_a/products/staging/product-deadbeef.webp"
  )
  assert.equal(nestedStaging.ok, true)

  const nestedTheme = validateProxyObjectPath(
    "/myshop/store_a/themes/theme_noir/banner-11223344.webp"
  )
  assert.equal(nestedTheme.ok, true)

  assert.equal(validateProxyObjectPath("/other/store_a/products/a.webp").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/../store_b/products/a.webp").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/%2e%2e/store_b/a.webp").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/brand/sub/a.webp").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/products/prod_1/extra/a.webp").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/invoices/sub/a.pdf").ok, false)
  assert.equal(validateProxyObjectPath("/myshop/store_a/a.webp").ok, false)
})

test("normalizeTigrisEndpoint and buildTigrisObjectUrl generate canonical virtual-hosted URLs", () => {
  assert.equal(normalizeTigrisEndpoint(undefined), "https://t3.storage.dev")
  assert.equal(normalizeTigrisEndpoint("http://insecure.example.com"), "https://t3.storage.dev")
  assert.equal(normalizeTigrisEndpoint("https://169.254.169.254"), "https://t3.storage.dev")
  assert.equal(normalizeTigrisEndpoint("https://127.0.0.1:9000"), "https://t3.storage.dev")
  assert.equal(normalizeTigrisEndpoint("https://user:pass@t3.storage.dev"), "https://t3.storage.dev")
  assert.equal(
    normalizeTigrisEndpoint("https://fly.storage.tigris.dev/"),
    "https://fly.storage.tigris.dev"
  )
  assert.equal(
    buildTigrisObjectUrl({
      endpoint: "https://t3.storage.dev",
      bucket: "myshop-private",
      key: "myshop/loja-a/products/tenis 1.webp",
    }),
    "https://myshop-private.t3.storage.dev/myshop/loja-a/products/tenis%201.webp"
  )
})

test("isAllowedPublicImageContentType allows WebP, JPEG, and PNG only", () => {
  assert.equal(isAllowedPublicImageContentType("image/webp; charset=binary"), true)
  assert.equal(isAllowedPublicImageContentType("image/jpeg"), true)
  assert.equal(isAllowedPublicImageContentType("image/png"), true)
  assert.equal(isAllowedPublicImageContentType("application/pdf"), false)
  assert.equal(isAllowedPublicImageContentType("image/svg+xml"), false)
  assert.equal(isAllowedPublicImageContentType("text/html"), false)
})

test("resolveSafePublicImageMimeType recovers octet-stream raster images and blocks active/video content", () => {
  assert.equal(resolveSafePublicImageMimeType("application/octet-stream", "hero-a1b2.webp"), "image/webp")
  assert.equal(resolveSafePublicImageMimeType(null, "foto.jpg"), "image/jpeg")
  assert.equal(resolveSafePublicImageMimeType("binary/octet-stream", "logo.png"), "image/png")
  assert.equal(resolveSafePublicImageMimeType("image/jpg", "a.jpg"), "image/jpeg")
  assert.equal(resolveSafePublicImageMimeType("application/octet-stream", "evil.svg"), null)
  assert.equal(resolveSafePublicImageMimeType("image/svg+xml", "logo.png"), null)
  assert.equal(resolveSafePublicImageMimeType("text/html", "hero.webp"), null)
  assert.equal(resolveSafePublicImageMimeType("video/mp4", "clip.webp"), null)
})

test("sanitizePublicImageHeaders enforces immutable public cache and strips upstream secrets", () => {
  const clean = sanitizePublicImageHeaders(
    new Headers({
      "Content-Type": "image/webp",
      "X-Amz-Request-Id": "secret-id",
      "Set-Cookie": "sid=abc",
      "Server": "Tigris",
      "X-Powered-By": "S3",
      "Cache-Control": "private, no-store",
    })
  )
  assert.equal(clean.get("Cache-Control"), IMMUTABLE_CACHE_CONTROL)
  assert.equal(clean.get("X-Content-Type-Options"), "nosniff")
  assert.equal(clean.get("Cross-Origin-Resource-Policy"), "cross-origin")
  assert.equal(clean.get("Access-Control-Allow-Origin"), "*")
  assert.equal(clean.get("X-Amz-Request-Id"), null)
  assert.equal(clean.get("Set-Cookie"), null)
  assert.equal(clean.get("Server"), null)
  assert.equal(clean.get("X-Powered-By"), null)
})
