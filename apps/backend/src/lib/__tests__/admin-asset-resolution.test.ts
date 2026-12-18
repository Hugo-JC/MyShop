import assert from "node:assert/strict"
import test from "node:test"
import {
  createNextUniqueNavLink,
  resolveAdminAssetUrl,
} from "../../admin/lib/resolve-admin-asset-url"

const SAMPLE_BUNDLED = {
  "/images/hero_myshop_abstract_cartoon.jpg":
    "/app/assets/hero_myshop_abstract_cartoon-abc123.jpg",
  "/images/hero_sky_blue_wave.jpg": "/app/assets/hero_sky_blue_wave-def456.jpg",
}

test("resolveAdminAssetUrl resolves bundled preset paths and storefront-relative URLs without hitting :9000/images", () => {
  assert.equal(
    resolveAdminAssetUrl(
      "/images/hero_myshop_abstract_cartoon.jpg",
      SAMPLE_BUNDLED,
      "http://localhost:3000"
    ),
    "/app/assets/hero_myshop_abstract_cartoon-abc123.jpg"
  )

  assert.equal(
    resolveAdminAssetUrl(
      "/images/hero_sky_blue_wave.jpg?v=2",
      SAMPLE_BUNDLED,
      "http://localhost:3000"
    ),
    "/app/assets/hero_sky_blue_wave-def456.jpg"
  )

  assert.equal(
    resolveAdminAssetUrl(
      "/images/custom-banner.jpg",
      SAMPLE_BUNDLED,
      "http://localhost:3000/"
    ),
    "http://localhost:3000/images/custom-banner.jpg"
  )

  assert.equal(
    resolveAdminAssetUrl(
      "https://cdn.example.com/hero.webp",
      SAMPLE_BUNDLED,
      "http://localhost:3000"
    ),
    "https://cdn.example.com/hero.webp"
  )

  assert.equal(
    resolveAdminAssetUrl(
      "javascript:alert(1)",
      SAMPLE_BUNDLED,
      "http://localhost:3000"
    ),
    null
  )
})

test("createNextUniqueNavLink prevents duplicate Coleção nav link labels", () => {
  const base = [
    { label: "MyStore", href: "/mystore" },
    { label: "Essenciais", href: "/collections/everyday-basics" },
    { label: "Inverno", href: "/collections/winter-layers" },
  ]

  const firstAdded = createNextUniqueNavLink(base)
  assert.deepEqual(firstAdded, { label: "Coleção", href: "/mystore" })

  const secondAdded = createNextUniqueNavLink([...base, firstAdded])
  assert.deepEqual(secondAdded, { label: "Coleção 2", href: "/mystore" })

  const thirdAdded = createNextUniqueNavLink([...base, firstAdded, secondAdded])
  assert.deepEqual(thirdAdded, { label: "Coleção 3", href: "/mystore" })
})
