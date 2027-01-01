import assert from "node:assert/strict"
import test from "node:test"
import {
  getIntegrationsSummary,
  isTigrisConfiguredFromEnv,
  resolveStorageConfig,
} from "../integrations-status"
import {
  buildTigrisMediaUrl,
  buildTigrisObjectKey,
  buildTigrisPublicUrl,
  extractTigrisKeyFromUrl,
  isAllowedPresignMimeType,
  isAllowedPublicImageContentType,
  isKeyOwnedByStore,
  isPublicMediaFolder,
  normalizeTigrisEndpoint,
  STAGING_ENTITY_SEGMENT,
} from "../tigris-storage"

test("resolveStorageConfig defaults to private Tigris bucket with backend proxy and ignores legacy B2/S3 vars", () => {
  const cfg = resolveStorageConfig({
    TIGRIS_BUCKET: "myshop-private",
    TIGRIS_ACCESS_KEY_ID: "tid_test_123",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_never_leak",
    MEDUSA_BACKEND_URL: "https://api.myshop.ao/",
    B2_BUCKET: "legacy-b2",
    S3_BUCKET: "legacy-s3",
  })

  assert.equal(cfg.configured, true)
  assert.equal(cfg.provider, "tigris")
  assert.equal(cfg.visibility, "private")
  assert.equal(cfg.bucket, "myshop-private")
  assert.equal(cfg.privateBucket, "myshop-private")
  assert.equal(cfg.publicBucket, "myshop-private")
  assert.equal(cfg.region, "auto")
  assert.equal(cfg.endpoint, "https://t3.storage.dev")
  assert.equal(cfg.proxyMode, "backend-proxy")
  assert.equal(cfg.fileUrl, "https://api.myshop.ao/media")
  assert.equal(cfg.forcePathStyle, false)

  const noBackendUrlDev = resolveStorageConfig({
    TIGRIS_PRIVATE_BUCKET: "myshop-private",
    TIGRIS_ACCESS_KEY_ID: "tid_test_123",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_never_leak",
  })
  assert.equal(noBackendUrlDev.proxyMode, "backend-proxy")
  assert.equal(noBackendUrlDev.fileUrl, "http://localhost:9000/media")

  const noBackendUrlProd = resolveStorageConfig({
    NODE_ENV: "production",
    TIGRIS_PRIVATE_BUCKET: "myshop-private",
    TIGRIS_ACCESS_KEY_ID: "tid_test_123",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_never_leak",
  })
  assert.equal(noBackendUrlProd.proxyMode, "backend-proxy")
  assert.equal(noBackendUrlProd.fileUrl, "/media")

  assert.equal(
    isTigrisConfiguredFromEnv({
      B2_BUCKET: "legacy-b2",
      S3_BUCKET: "legacy-s3",
    }),
    false
  )
})

test("resolveStorageConfig supports custom proxy domain, explicit public bucket, and local dev override", () => {
  const customPrivate = resolveStorageConfig({
    TIGRIS_PRIVATE_BUCKET: "myshop-private",
    TIGRIS_PUBLIC_URL: "https://media.myshop.ao/media/",
    TIGRIS_ACCESS_KEY_ID: "tid_1",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_1",
  })
  assert.equal(customPrivate.visibility, "private")
  assert.equal(customPrivate.proxyMode, "custom-domain")
  assert.equal(customPrivate.fileUrl, "https://media.myshop.ao")

  const publicBucket = resolveStorageConfig({
    TIGRIS_PUBLIC_BUCKET: "myshop-public",
    TIGRIS_BUCKET_VISIBILITY: "public",
    TIGRIS_ACCESS_KEY_ID: "tid_1",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_1",
  })
  assert.equal(publicBucket.visibility, "public")
  assert.equal(publicBucket.proxyMode, "direct-public")
  assert.equal(publicBucket.fileUrl, "https://myshop-public.t3.storage.dev")

  const localOverride = resolveStorageConfig({
    MYSHOP_STORAGE_DRIVER: "local",
    TIGRIS_BUCKET: "myshop-private",
    TIGRIS_ACCESS_KEY_ID: "tid_1",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_1",
  })
  assert.equal(localOverride.configured, false)
  assert.equal(localOverride.provider, "local")
  assert.equal(localOverride.proxyMode, "local")
})

test("Tigris endpoint, media URL modes, folder isolation, key scoping, and MIME safeguards", () => {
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
    entityId: "prod_123",
    filename: "../Foto Produto.png",
    ext: "webp",
    hash: "a1b2c3d4",
  })
  assert.equal(key, "myshop/store_alpha/products/prod_123/foto-produto-a1b2c3d4.webp")
  assert.equal(key.includes(".."), false)
  assert.equal(isKeyOwnedByStore(key, "store_alpha"), true)
  assert.equal(isKeyOwnedByStore(key, "store_beta"), false)
  assert.equal(isKeyOwnedByStore("myshop/store_alpha/../store_beta/a.webp", "store_alpha"), false)

  // New unsaved products go to staging/ until promoted
  const stagingKey = buildTigrisObjectKey({
    storeId: "store_alpha",
    folder: "products",
    filename: "imagem.png",
    ext: "webp",
    hash: "deadbeef",
  })
  assert.equal(
    stagingKey,
    `myshop/store_alpha/products/${STAGING_ENTITY_SEGMENT}/product-deadbeef.webp`
  )

  // Hero / brand / editorial use semantic names + short hash (4 segments)
  assert.equal(
    buildTigrisObjectKey({
      storeId: "store_alpha",
      folder: "hero",
      filename: "image.webp",
      ext: "webp",
      hash: "11223344",
    }),
    "myshop/store_alpha/hero/hero-11223344.webp"
  )
  assert.equal(
    buildTigrisObjectKey({
      storeId: "store_alpha",
      folder: "brand",
      filename: "upload.png",
      ext: "webp",
      hash: "55667788",
    }),
    "myshop/store_alpha/brand/logo-55667788.webp"
  )
  assert.equal(
    buildTigrisObjectKey({
      storeId: "store_alpha",
      folder: "themes",
      entityId: "theme_noir",
      filename: "banner.jpg",
      ext: "webp",
      hash: "99aabbcc",
    }),
    "myshop/store_alpha/themes/theme_noir/banner-99aabbcc.webp"
  )

  // Extraction accepts 4-segment and 5-segment (products/themes) keys only
  assert.equal(
    extractTigrisKeyFromUrl(`https://media.myshop.ao/${key}`),
    key
  )
  assert.equal(
    extractTigrisKeyFromUrl(`https://media.myshop.ao/${stagingKey}`),
    stagingKey
  )
  assert.equal(
    extractTigrisKeyFromUrl("/media/myshop/store_alpha/hero/hero-11223344.webp"),
    "myshop/store_alpha/hero/hero-11223344.webp"
  )
  assert.equal(
    extractTigrisKeyFromUrl("/media/myshop/store_alpha/brand/sub/logo.webp"),
    null
  )
  assert.equal(
    extractTigrisKeyFromUrl("/media/myshop/store_alpha/products/prod_1/extra/a.webp"),
    null
  )
  assert.equal(
    extractTigrisKeyFromUrl("/media/myshop/store_alpha/%2e%2e/store_beta/hero/a.webp"),
    null
  )

  // Public custom domain proxy URL (even if caller accidentally passed trailing /media)
  assert.equal(
    buildTigrisPublicUrl({
      publicUrl: "https://media.myshop.ao/media/",
      endpoint: "https://t3.storage.dev",
      bucket: "myshop-private",
      key,
      proxyMode: "custom-domain",
    }),
    `https://media.myshop.ao/${key}`
  )

  // Backend proxy URL works for relative /media, localhost dev, and HTTPS production
  assert.equal(
    buildTigrisMediaUrl({
      publicUrl: "/media",
      endpoint: "https://t3.storage.dev",
      bucket: "myshop-private",
      key,
      proxyMode: "backend-proxy",
    }),
    `/media/${key}`
  )
  assert.equal(
    buildTigrisMediaUrl({
      publicUrl: "http://localhost:9000/media",
      endpoint: "https://t3.storage.dev",
      bucket: "myshop-private",
      key,
      proxyMode: "backend-proxy",
    }),
    `http://localhost:9000/media/${key}`
  )
  assert.equal(
    buildTigrisMediaUrl({
      publicUrl: "http://evil.example.com/media",
      endpoint: "https://t3.storage.dev",
      bucket: "myshop-private",
      key,
      proxyMode: "backend-proxy",
    }),
    `/media/${key}`
  )

  // Public vs private-only folders
  assert.equal(isPublicMediaFolder("products"), true)
  assert.equal(isPublicMediaFolder("brand"), true)
  assert.equal(isPublicMediaFolder("hero"), true)
  assert.equal(isPublicMediaFolder("editorial"), true)
  assert.equal(isPublicMediaFolder("themes"), true)
  assert.equal(isPublicMediaFolder("invoices"), false)
  assert.equal(isPublicMediaFolder("digital"), false)
  assert.equal(isPublicMediaFolder("documents"), false)

  // MIME checks
  assert.equal(isAllowedPresignMimeType("image/webp").ok, true)
  assert.equal(isAllowedPresignMimeType("image/svg+xml").ok, false)
  assert.equal(isAllowedPresignMimeType("video/mp4").ok, false)
  assert.equal(isAllowedPublicImageContentType("image/webp; charset=binary"), true)
  assert.equal(isAllowedPublicImageContentType("application/pdf"), false)
  assert.equal(isAllowedPublicImageContentType("image/svg+xml"), false)
})

test("getIntegrationsSummary reports private Tigris Storage cleanly without exposing secrets", () => {
  const summary = getIntegrationsSummary({
    TIGRIS_PRIVATE_BUCKET: "myshop-priv",
    TIGRIS_PUBLIC_URL: "https://media.myshop.ao",
    TIGRIS_ACCESS_KEY_ID: "tid_pub",
    TIGRIS_SECRET_ACCESS_KEY: "tsec_super_secret_value",
  })
  const serialized = JSON.stringify(summary)
  assert.equal(serialized.includes("tsec_super_secret_value"), false)

  const storageItem = summary.items.find((i) => i.id === "tigris_storage")
  assert.ok(storageItem)
  assert.equal(storageItem.name, "Tigris Storage (Bucket Privado + Proxy Público)")
  assert.equal(storageItem.configured, true)
  assert.equal(storageItem.mode, "live")
  assert.ok(storageItem.summary.includes("myshop-priv"))
  assert.ok(storageItem.summary.includes("https://media.myshop.ao"))
})
