import {
  extractStoreIdFromAdminPath,
  isStoreOwnedBy,
} from "../store-ownership"

describe("store ownership", () => {
  it("extracts the store id from admin store paths", () => {
    expect(extractStoreIdFromAdminPath("/admin/mystore/stores/st_1")).toBe("st_1")
    expect(
      extractStoreIdFromAdminPath("/admin/mystore/stores/st_1/theme/draft?x=1")
    ).toBe("st_1")
    expect(extractStoreIdFromAdminPath("/admin/myshop/stores/st_2/theme")).toBe("st_2")
    expect(extractStoreIdFromAdminPath("/admin/mystore/mcp/stores/st_3")).toBe("st_3")
  })

  it("ignores collection routes", () => {
    expect(extractStoreIdFromAdminPath("/admin/mystore/stores")).toBeNull()
    expect(extractStoreIdFromAdminPath("/admin/mystore/stores/sync")).toBeNull()
    expect(extractStoreIdFromAdminPath("/admin/products/prod_1")).toBeNull()
  })

  it("only the owner can open a store", () => {
    expect(isStoreOwnedBy({ owner_user_id: "user_a" }, "user_a")).toBe(true)
    expect(isStoreOwnedBy({ owner_user_id: "user_a" }, "user_b")).toBe(false)
    expect(isStoreOwnedBy({ owner_user_id: null }, "user_a")).toBe(false)
    expect(isStoreOwnedBy(null, "user_a")).toBe(false)
  })
})
