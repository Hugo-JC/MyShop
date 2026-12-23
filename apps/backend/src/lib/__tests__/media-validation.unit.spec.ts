import assert from "node:assert/strict"
import test from "node:test"
import {
  getMaxUploadBytesForFolder,
  MAX_BANNER_UPLOAD_BYTES,
  MAX_PRODUCT_UPLOAD_BYTES,
  validateExternalVideoUrl,
  validateRasterImageUpload,
} from "../media-validation"

function makeWebpBuffer(sizeBytes: number): Buffer {
  const buf = Buffer.alloc(Math.max(sizeBytes, 16), 0x00)
  buf.write("RIFF", 0, "ascii")
  buf.writeUInt32LE(buf.length - 8, 4)
  buf.write("WEBP", 8, "ascii")
  return buf
}

function makePngBuffer(sizeBytes = 24): Buffer {
  const buf = Buffer.alloc(Math.max(sizeBytes, 16), 0x00)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0)
  return buf
}

function makeJpegBuffer(sizeBytes = 24): Buffer {
  const buf = Buffer.alloc(Math.max(sizeBytes, 16), 0x00)
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]).copy(buf, 0)
  return buf
}

test("getMaxUploadBytesForFolder enforces 1.5 MB for products and 4 MB for banners/themes", () => {
  assert.equal(MAX_PRODUCT_UPLOAD_BYTES, Math.floor(1.5 * 1024 * 1024))
  assert.equal(MAX_BANNER_UPLOAD_BYTES, 4 * 1024 * 1024)
  assert.equal(getMaxUploadBytesForFolder("products"), MAX_PRODUCT_UPLOAD_BYTES)
  assert.equal(getMaxUploadBytesForFolder(" PRODUCTS "), MAX_PRODUCT_UPLOAD_BYTES)
  assert.equal(getMaxUploadBytesForFolder("hero"), MAX_BANNER_UPLOAD_BYTES)
  assert.equal(getMaxUploadBytesForFolder("brand"), MAX_BANNER_UPLOAD_BYTES)
  assert.equal(getMaxUploadBytesForFolder("editorial"), MAX_BANNER_UPLOAD_BYTES)
  assert.equal(getMaxUploadBytesForFolder("themes"), MAX_BANNER_UPLOAD_BYTES)
  assert.equal(getMaxUploadBytesForFolder(undefined), MAX_BANNER_UPLOAD_BYTES)
})

test("validateRasterImageUpload accepts valid PNG, JPEG and WebP magic bytes", () => {
  const webpRes = validateRasterImageUpload({
    mimeType: "image/webp",
    contentBase64: makeWebpBuffer(64).toString("base64"),
    folder: "products",
  })
  assert.equal(webpRes.ok, true)
  if (webpRes.ok) {
    assert.equal(webpRes.ext, "webp")
    assert.equal(webpRes.mimeType, "image/webp")
  }

  const pngRes = validateRasterImageUpload({
    mimeType: "image/png",
    contentBase64: `data:image/png;base64,${makePngBuffer().toString("base64")}`,
    folder: "brand",
  })
  assert.equal(pngRes.ok, true)
  if (pngRes.ok) {
    assert.equal(pngRes.ext, "png")
  }

  const jpgRes = validateRasterImageUpload({
    mimeType: "image/jpg",
    contentBase64: makeJpegBuffer().toString("base64"),
    folder: "hero",
  })
  assert.equal(jpgRes.ok, true)
  if (jpgRes.ok) {
    assert.equal(jpgRes.ext, "jpg")
    assert.equal(jpgRes.mimeType, "image/jpeg")
  }
})

test("validateRasterImageUpload returns FILE_TOO_LARGE above folder cap", () => {
  const productOver = makeWebpBuffer(MAX_PRODUCT_UPLOAD_BYTES + 10)
  const productRes = validateRasterImageUpload({
    mimeType: "image/webp",
    contentBase64: productOver.toString("base64"),
    folder: "products",
  })
  assert.equal(productRes.ok, false)
  if (!productRes.ok) {
    assert.equal(productRes.errorCode, "FILE_TOO_LARGE")
    assert.ok(productRes.message.includes("1.5 MB"))
  }

  // Same 2 MB file must pass in hero/brand folder (4 MB limit)
  const bannerOk = makeWebpBuffer(2 * 1024 * 1024)
  const heroRes = validateRasterImageUpload({
    mimeType: "image/webp",
    contentBase64: bannerOk.toString("base64"),
    folder: "hero",
  })
  assert.equal(heroRes.ok, true)

  // Over 4 MB must fail in hero/brand folder with FILE_TOO_LARGE
  const bannerOver = makeWebpBuffer(MAX_BANNER_UPLOAD_BYTES + 10)
  const brandRes = validateRasterImageUpload({
    mimeType: "image/webp",
    contentBase64: bannerOver.toString("base64"),
    folder: "brand",
  })
  assert.equal(brandRes.ok, false)
  if (!brandRes.ok) {
    assert.equal(brandRes.errorCode, "FILE_TOO_LARGE")
    assert.ok(brandRes.message.includes("4 MB"))
  }
})

test("validateRasterImageUpload blocks SVG, video MIME types, and MIME spoofing", () => {
  const svgRes = validateRasterImageUpload({
    mimeType: "image/svg+xml",
    contentBase64: Buffer.from("<svg></svg>").toString("base64"),
    folder: "products",
  })
  assert.equal(svgRes.ok, false)
  if (!svgRes.ok) {
    assert.equal(svgRes.errorCode, "INVALID_DATA")
  }

  const videoRes = validateRasterImageUpload({
    mimeType: "video/mp4",
    contentBase64: Buffer.from("0000000000000000").toString("base64"),
    folder: "products",
  })
  assert.equal(videoRes.ok, false)
  if (!videoRes.ok) {
    assert.equal(videoRes.errorCode, "INVALID_DATA")
  }

  const spoofRes = validateRasterImageUpload({
    mimeType: "image/webp",
    contentBase64: makePngBuffer().toString("base64"),
    folder: "products",
  })
  assert.equal(spoofRes.ok, false)
  if (!spoofRes.ok) {
    assert.equal(spoofRes.errorCode, "INVALID_DATA")
  }
})

test("validateExternalVideoUrl accepts HTTPS TikTok/Instagram/YouTube and rejects others", () => {
  const yt = validateExternalVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
  assert.equal(yt.ok, true)
  if (yt.ok) assert.equal(yt.platform, "youtube")

  const ytShort = validateExternalVideoUrl("https://youtu.be/dQw4w9WgXcQ")
  assert.equal(ytShort.ok, true)
  if (ytShort.ok) assert.equal(ytShort.platform, "youtube")

  const tt = validateExternalVideoUrl("https://www.tiktok.com/@loja/video/123456")
  assert.equal(tt.ok, true)
  if (tt.ok) assert.equal(tt.platform, "tiktok")

  const ig = validateExternalVideoUrl("https://www.instagram.com/reel/AbCdEf/")
  assert.equal(ig.ok, true)
  if (ig.ok) assert.equal(ig.platform, "instagram")

  assert.equal(validateExternalVideoUrl("http://www.youtube.com/watch?v=1").ok, false)
  assert.equal(validateExternalVideoUrl("https://evil.example.com/video.mp4").ok, false)
  assert.equal(validateExternalVideoUrl("https://youtube.com.evil.com/watch?v=1").ok, false)
  assert.equal(validateExternalVideoUrl("javascript:alert(1)").ok, false)
  assert.equal(validateExternalVideoUrl("   ").ok, false)
})
