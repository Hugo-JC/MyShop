import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  enforceAdminStoreOwnershipMiddleware,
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

  it("ignores collection routes and malformed encoding safely", () => {
    expect(extractStoreIdFromAdminPath("/admin/mystore/stores")).toBeNull()
    expect(extractStoreIdFromAdminPath("/admin/mystore/stores/sync")).toBeNull()
    expect(extractStoreIdFromAdminPath("/admin/products/prod_1")).toBeNull()
    expect(extractStoreIdFromAdminPath("/admin/mystore/stores/%E0%A4%A")).toBeNull()
  })

  it("returns 400 instead of bypassing ownership on malformed store id encoding", async () => {
    const status = jest.fn()
    const json = jest.fn()
    const next = jest.fn()
    const res = { status, json } as unknown as MedusaResponse
    status.mockReturnValue(res)

    await enforceAdminStoreOwnershipMiddleware(
      { originalUrl: "/admin/mystore/stores/%E0%A4%A/theme" } as MedusaRequest,
      res,
      next
    )

    expect(status).toHaveBeenCalledWith(400)
    expect(next).not.toHaveBeenCalled()
  })

  it("only the owner can open a store", () => {
    expect(isStoreOwnedBy({ owner_user_id: "user_a" }, "user_a")).toBe(true)
    expect(isStoreOwnedBy({ owner_user_id: "user_a" }, "user_b")).toBe(false)
    expect(isStoreOwnedBy({ owner_user_id: null }, "user_a")).toBe(false)
    expect(isStoreOwnedBy(null, "user_a")).toBe(false)
  })
})
