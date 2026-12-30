import { planOrphanStoreDataCleanup } from "../orphan-store-data"

const base = {
  storeIds: ["s_live"],
  storeChannelIds: ["sc_live"],
  products: [],
  tags: [],
  types: [],
  collections: [],
  categories: [],
  inventoryItems: [],
  inventoryLinks: [],
}

describe("planOrphanStoreDataCleanup", () => {
  it("removes rows of deleted stores and keeps live and seed data", () => {
    const plan = planOrphanStoreDataCleanup({
      ...base,
      products: [
        { id: "p_live", metadata: { myshop_store_id: "s_live" }, sales_channels: [{ id: "sc_live" }] },
        { id: "p_gone", metadata: { myshop_store_id: "s_gone" }, sales_channels: [] },
        { id: "p_gone_channel", metadata: null, sales_channels: [{ id: "sc_gone" }] },
        { id: "p_seed", metadata: null, sales_channels: [] },
      ],
      tags: [
        { id: "t_live", metadata: { myshop_store_id: "s_live" }, products: [] },
        { id: "t_gone", metadata: { myshop_store_id: "s_gone" }, products: [{ id: "p_live" }] },
        { id: "t_unused", metadata: null, products: [] },
        { id: "t_only_dead", metadata: null, products: [{ id: "p_gone" }] },
        { id: "t_seed", metadata: null, products: [{ id: "p_seed" }] },
      ],
      inventoryItems: [{ id: "i_linked" }, { id: "i_free" }],
      inventoryLinks: [{ variant_id: "v", inventory_item_id: "i_linked" }],
    })
    expect(plan.product_ids.sort()).toEqual(["p_gone", "p_gone_channel"])
    expect(plan.tag_ids.sort()).toEqual(["t_gone", "t_only_dead", "t_unused"])
    expect(plan.inventory_item_ids).toEqual(["i_free"])
  })
})
