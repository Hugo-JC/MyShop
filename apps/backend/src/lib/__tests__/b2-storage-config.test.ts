import assert from "node:assert/strict"
import test from "node:test"
import {
  getIntegrationsSummary,
  isB2ConfiguredFromEnv,
  isS3ConfiguredFromEnv,
  resolveStorageConfig,
} from "../integrations-status"

test("resolveStorageConfig prioritizes Backblaze B2 over fallback S3/R2 and computes defaults", () => {
  const cfg = resolveStorageConfig({
    B2_BUCKET: "myshop-media-ao",
    B2_ENDPOINT: "https://s3.us-west-004.backblazeb2.com/",
    B2_KEY_ID: "b2_key_123",
    B2_APPLICATION_KEY: "b2_secret_never_leak",
    S3_BUCKET: "legacy-s3",
    S3_ACCESS_KEY_ID: "s3_key",
    S3_SECRET_ACCESS_KEY: "s3_secret",
    S3_FILE_URL: "https://cdn.example.com",
  })

  assert.equal(cfg.configured, true)
  assert.equal(cfg.provider, "backblaze_b2")
  assert.equal(cfg.bucket, "myshop-media-ao")
  assert.equal(cfg.region, "us-west-004")
  assert.equal(cfg.endpoint, "https://s3.us-west-004.backblazeb2.com")
  assert.equal(cfg.fileUrl, "https://s3.us-west-004.backblazeb2.com/myshop-media-ao")
  assert.equal(cfg.forcePathStyle, true)
  assert.equal(
    isB2ConfiguredFromEnv({
      B2_BUCKET: "myshop-media-ao",
      B2_ENDPOINT: "https://s3.us-west-004.backblazeb2.com",
      B2_KEY_ID: "k",
      B2_APPLICATION_KEY: "s",
    }),
    true
  )
})

test("resolveStorageConfig falls back to S3/R2 when Backblaze B2 is omitted and local otherwise", () => {
  const s3Cfg = resolveStorageConfig({
    S3_BUCKET: "r2-bucket",
    S3_ACCESS_KEY_ID: "ak_1",
    S3_SECRET_ACCESS_KEY: "sk_1",
    S3_FILE_URL: "https://assets.myshop.ao",
    S3_ENDPOINT: "https://account.r2.cloudflarestorage.com",
    S3_FORCE_PATH_STYLE: "true",
  })

  assert.equal(s3Cfg.configured, true)
  assert.equal(s3Cfg.provider, "s3_r2")
  assert.equal(s3Cfg.forcePathStyle, true)
  assert.equal(isB2ConfiguredFromEnv({ S3_BUCKET: "r2-bucket" }), false)
  assert.equal(
    isS3ConfiguredFromEnv({
      S3_BUCKET: "r2-bucket",
      S3_ACCESS_KEY_ID: "ak_1",
      S3_SECRET_ACCESS_KEY: "sk_1",
      S3_FILE_URL: "https://assets.myshop.ao",
    }),
    true
  )

  const localCfg = resolveStorageConfig({})
  assert.equal(localCfg.configured, false)
  assert.equal(localCfg.provider, "local")
})

test("getIntegrationsSummary reports Backblaze B2 cleanly without exposing secrets", () => {
  const summary = getIntegrationsSummary({
    B2_BUCKET: "myshop-prod-b2",
    B2_REGION: "eu-central-003",
    B2_KEY_ID: "004abcd",
    B2_APPLICATION_KEY: "K004_super_secret_key",
  })

  const serialized = JSON.stringify(summary)
  assert.equal(serialized.includes("K004_super_secret_key"), false)

  const storageItem = summary.items.find((i) => i.id === "s3_storage")
  assert.ok(storageItem)
  assert.equal(storageItem.name, "Backblaze B2 Cloud Storage")
  assert.equal(storageItem.configured, true)
  assert.equal(storageItem.mode, "live")
  assert.ok(storageItem.summary.includes("myshop-prod-b2"))
})
