import {
  CreateStoreProductSchema,
  ProvisionStoreSchema,
  UpdateStoreInventorySchema,
} from "../middlewares"

describe("ProvisionStoreSchema", () => {
  const validStore = {
    name: "Minha loja",
    slug: "minha-loja",
    primary_domain: "minha-loja.example.com",
  }

  it("rejects client-supplied Medusa store and sales channel links", () => {
    const result = ProvisionStoreSchema.safeParse({
      ...validStore,
      medusa_store_id: "store_another_account",
      sales_channel_id: "sc_global",
    })

    expect(result.success).toBe(false)
  })

  it("accepts a store without client-controlled platform links", () => {
    const result = ProvisionStoreSchema.safeParse(validStore)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).not.toHaveProperty("medusa_store_id")
      expect(result.data).not.toHaveProperty("sales_channel_id")
    }
  })
})

describe("CreateStoreProductSchema", () => {
  it("rejects client-controlled sales channel assignment", () => {
    const result = CreateStoreProductSchema.safeParse({
      store_id: "store_owned",
      title: "Produto da loja",
      sales_channel_id: "sc_global",
    })

    expect(result.success).toBe(false)
  })
})

describe("UpdateStoreInventorySchema", () => {
  const validUpdate = {
    store_id: "store_owned",
    inventory_item_id: "iitem_owned",
    location_id: "loc_primary",
    stocked_quantity: 12,
  }

  it("accepts a store-scoped inventory update", () => {
    expect(UpdateStoreInventorySchema.safeParse(validUpdate).success).toBe(true)
  })

  it("rejects extra client-controlled scope fields", () => {
    expect(
      UpdateStoreInventorySchema.safeParse({
        ...validUpdate,
        owner_user_id: "another_user",
      }).success
    ).toBe(false)
  })
})
