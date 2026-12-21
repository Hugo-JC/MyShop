/// <reference types="jest" />
import { isDedicatedSalesChannelForStore } from "../store-cleanup"

const store = { name: "CapShop", slug: "capshop" }

describe("store-cleanup", () => {
  it("deteta canal dedicado pela descricao do tenant", () => {
    expect(
      isDedicatedSalesChannelForStore(
        {
          id: "sc_1",
          name: "Qualquer nome",
          description: "Dedicated sales channel for MyShop tenant capshop",
        },
        store
      )
    ).toBe(true)
  })

  it("deteta canal dedicado pelo nome composto", () => {
    expect(
      isDedicatedSalesChannelForStore(
        { id: "sc_2", name: "CapShop (capshop)", description: null },
        store
      )
    ).toBe(true)
  })

  it("nunca apaga canais partilhados ou de outra loja", () => {
    expect(
      isDedicatedSalesChannelForStore(
        {
          id: "sc_default",
          name: "Default Sales Channel",
          description: "Canal principal da plataforma",
        },
        store
      )
    ).toBe(false)
    expect(
      isDedicatedSalesChannelForStore(
        {
          id: "sc_other",
          name: "Outra (outra)",
          description: "Dedicated sales channel for MyShop tenant outra",
        },
        store
      )
    ).toBe(false)
    expect(isDedicatedSalesChannelForStore(null, store)).toBe(false)
  })
})
