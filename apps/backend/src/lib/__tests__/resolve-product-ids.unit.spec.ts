import { resolveProductIds } from "../../search/helpers/resolve-product-ids"

const ctx = (data: unknown[]) =>
  ({
    container: {
      query: {
        graph: async () => ({ data }),
        search: async () => ({ search_result: { hits: [] } }),
      },
    },
  }) as never

describe("resolveProductIds", () => {
  it("ignores missing rows on product-option.deleted instead of crashing", async () => {
    const ids = await resolveProductIds(
      { name: "product-option.deleted", data: { id: "opt_1" } },
      ctx([undefined, { product_id: "prod_1" }, null])
    )
    expect(ids).toEqual(["prod_1"])
  })

  it("returns nothing when the lookup itself fails", async () => {
    const failing = {
      container: { query: { graph: async () => { throw new Error("gone") } } },
    } as never
    const ids = await resolveProductIds(
      { name: "product-option.deleted", data: { id: "opt_1" } },
      failing
    )
    expect(ids).toEqual([])
  })
})
