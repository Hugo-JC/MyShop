import assert from "node:assert/strict"
import test from "node:test"
import {
  getIntegrationsSummary,
  isTigrisConfiguredFromEnv,
  resolveStorageConfig,
} from "../integrations-status"
import {
  buildTigrisObjectKey,
  buildTigrisPublicUrl,
  isAllowedPresignMimeType,
  isKeyOwnedByStore,
  normalizeTigrisEndpoint,
} from "../tigris-storage"

test("resolveStorageConfig uses Tigris Storage with canonical endpoint and ignores legacy B2/S3 vars", () => {
  const cfg = resolveStorageConfig({
    TIGRIS_PUBLIC_BUCKET: "myshop-public",
    TIGRIS_PRIVATE_BUCKET: "myshop-private",
    TIGRIS_ACCESS_KEY_ID: "tid_test_123",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_never_leak",
    B2_BUCKET: "legacy-b2",
    S3_BUCKET: "legacy-s3",
  })

  assert.equal(cfg.configured, true)
  assert.equal(cfg.provider, "tigris")
  assert.equal(cfg.publicBucket, "myshop-public")
  assert.equal(cfg.privateBucket, "myshop-private")
  assert.equal(cfg.region, "auto")
  assert.equal(cfg.endpoint, "https://t3.storage.dev")
  assert.equal(cfg.fileUrl, "https://myshop-public.t3.storage.dev")
  assert.equal(cfg.forcePathStyle, false)

  assert.equal(
    isTigrisConfiguredFromEnv({
      B2_BUCKET: "legacy-b2",
      S3_BUCKET: "legacy-s3",
    }),
    false
  )
})

test("resolveStorageConfig supports custom public domain and local dev override", () => {
  const custom = resolveStorageConfig({
    TIGRIS_PUBLIC_BUCKET: "myshop-public",
    TIGRIS_PUBLIC_URL: "https://cdn.myshop.ao/",
    TIGRIS_ACCESS_KEY_ID: "tid_1",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_1",
  })
  assert.equal(custom.fileUrl, "https://cdn.myshop.ao")

  const localOverride = resolveStorageConfig({
    MYSHOP_STORAGE_DRIVER: "local",
    TIGRIS_PUBLIC_BUCKET: "myshop-public",
    TIGRIS_ACCESS_KEY_ID: "tid_1",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_1",
  })
  assert.equal(localOverride.configured, false)
  assert.equal(localOverride.provider, "local")
})

test("Tigris endpoint, URL, key scoping, and MIME validation safeguards", () => {
  assert.equal(normalizeTigrisEndpoint(undefined), "https://t3.storage.dev")
  assert.equal(
    normalizeTigrisEndpoint("https://fly.storage.tigris.dev/"),
    "https://fly.storage.tigris.dev"
  )
  assert.throws(() => normalizeTigrisEndpoint("http://t3.storage.dev"))
  assert.throws(() => normalizeTigrisEndpoint("https://169.254.169.254"))

  const key = buildTigrisObjectKey({
    storeId: "store_alpha",
    folder: "products",
    filename: "../Foto Produto.png",
    ext: "webp",
  })
  assert.ok(key.startsWith("myshop/store_alpha/products/"))
  assert.equal(key.includes(".."), false)
  assert.equal(isKeyOwnedByStore(key, "store_alpha"), true)
  assert.equal(isKeyOwnedByStore(key, "store_beta"), false)
  assert.equal(isKeyOwnedByStore("myshop/store_alpha/../store_beta/a.webp", "store_alpha"), false)

  assert.equal(
    buildTigrisPublicUrl({
      publicUrl: "https://cdn.myshop.ao/",
      endpoint: "https://t3.storage.dev",
      bucket: "myshop-public",
      key,
    }),
    `https://cdn.myshop.ao/${key}`
  )

  assert.equal(isAllowedPresignMimeType("image/webp").ok, true)
  assert.equal(isAllowedPresignMimeType("image/svg+xml").ok, false)
  assert.equal(isAllowedPresignMimeType("video/mp4").ok, false)
})

test("getIntegrationsSummary reports Tigris Storage cleanly without exposing secrets", () => {
  const summary = getIntegrationsSummary({
    TIGRIS_PUBLIC_BUCKET: "myshop-pub",
    TIGRIS_PRIVATE_BUCKET: "myshop-priv",
    TIGRIS_PUBLIC_URL: "https://cdn.myshop.ao",
    TIGRIS_ACCESS_KEY_ID: "tid_pub",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_super_secret_value",
  })
  const serialized = JSON.stringify(summary)
  assert.equal(serialized.includes("tsec_super_secret_value"), false)

  const storageItem = summary.items.find((i) => i.id === "tigris_storage")
  assert.ok(storageItem)
  assert.equal(storageItem.name, "Tigris Storage (Global, Zero Egress)")
  assert.equal(storageItem.configured, true)
  assert.equal(storageItem.mode, "live")
  assert.ok(storageItem.summary.includes("myshop-pub"))
})
