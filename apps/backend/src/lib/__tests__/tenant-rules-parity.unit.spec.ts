/// <reference types="jest" />
import * as sharedRules from "@myshop/tenant-rules"
import { buildPublicDirectory } from "../store-directory"
import * as backendRules from "../tenant-slug"

describe("tenant-rules parity", () => {
  it("re-exports the shared reserved list and slug functions", () => {
    expect(backendRules.RESERVED_STORE_SLUGS).toBe(
      sharedRules.RESERVED_STORE_SLUGS
    )
    expect(backendRules.slugifyStoreName).toBe(sharedRules.slugifyStoreName)
    expect(backendRules.validateStoreSlug).toBe(sharedRules.validateStoreSlug)
    expect(backendRules.deriveUniqueStoreSlug).toBe(
      sharedRules.deriveUniqueStoreSlug
    )
    expect(backendRules.findDuplicateStoreName).toBe(
      sharedRules.findDuplicateStoreName
    )
  })

  it("rejects every reserved slug", () => {
    for (const slug of sharedRules.RESERVED_STORE_SLUGS) {
      expect(backendRules.isReservedStoreSlug(slug)).toBe(true)
      expect(backendRules.validateStoreSlug(slug).valid).toBe(false)
    }
  })
})

describe("buildPublicDirectory", () => {
  it("keeps only valid non-reserved slugs, deduplicated and without internal ids", () => {
    const payload = buildPublicDirectory([
      { slug: "Aurora-Cove", default_country_code: "AO" } as never,
      { slug: "aurora-cove", default_country_code: "ao" },
      { slug: "checkout", default_country_code: "dk" },
      { slug: "bad_slug!", default_country_code: "dk" },
      { slug: "flagship-store", default_country_code: "ZZ" },
    ])

    expect(payload).toEqual({
      count: 2,
      stores: [
        { slug: "aurora-cove", default_country_code: "ao" },
        { slug: "flagship-store", default_country_code: "zz" },
      ],
    })
    expect(JSON.stringify(payload)).not.toContain("id")
  })
})
