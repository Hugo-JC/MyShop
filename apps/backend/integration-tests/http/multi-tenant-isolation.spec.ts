import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import { seedThemes } from "../../src/modules/myshop/seed-themes"

/**
 * Two admin accounts, each with its own store, against a real database:
 * products, storefronts, customers, customer groups, variants, inventory,
 * orders and returns must never cross from one store to the other.
 */

jest.setTimeout(240 * 1000)

type Admin = { token: string; userId: string; storeId: string; channelId: string; slug: string }

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    let a: Admin
    let b: Admin
    let publishableKey: string
    let customerA: string
    let customerB: string
    let orderA: string
    const h = (admin: Admin) => ({ headers: { authorization: `Bearer ${admin.token}` } })
    const ok = { validateStatus: () => true }

    async function createAdmin(email: string): Promise<{ token: string; userId: string }> {
      const container = getContainer()
      const password = "Sup3r-Secret-Pass!"
      const reg = await api.post("/auth/user/emailpass/register", { email, password }, ok)
      expect(reg.status).toBe(200)
      const userService = container.resolve(Modules.USER)
      const authService = container.resolve(Modules.AUTH)
      const [user] = await userService.createUsers([{ email }])
      const [identity] = await authService.listAuthIdentities({
        provider_identities: { entity_id: email },
      } as never)
      await authService.updateAuthIdentities({
        id: identity.id,
        app_metadata: { user_id: user.id },
      })
      const login = await api.post("/auth/user/emailpass", { email, password }, ok)
      expect(login.status).toBe(200)
      return { token: login.data.token, userId: user.id }
    }

    async function createStore(
      admin: { token: string; userId: string },
      name: string,
      slug: string
    ): Promise<Admin> {
      const headers = { headers: { authorization: `Bearer ${admin.token}` } }
      const res = await api.post("/admin/mystore/stores", { name, slug, primary_domain: `${slug}.myshop.test` }, { ...headers, ...ok })
      if (res.status !== 200) throw new Error(`store: ${res.status} ${JSON.stringify(res.data)}`)
      const storeId = res.data.store.id as string
      const active = await api.post("/admin/mystore/active-store", { store_id: storeId }, { ...headers, ...ok })
      expect(active.status).toBe(200)
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({
        entity: "myshop_store",
        fields: ["id", "sales_channel_id"],
        filters: { id: storeId },
      })
      const channelId = (data[0] as { sales_channel_id: string }).sales_channel_id
      expect(channelId).toBeTruthy()
      return { ...admin, storeId, channelId, slug }
    }

    const storefront = (store: Admin) => ({
      headers: {
        "x-publishable-api-key": publishableKey,
        "x-myshop-tenant": store.slug,
      },
      validateStatus: () => true,
    })

    async function createProduct(admin: Admin, title: string, salesChannelId?: string) {
      const res = await api.post(
        "/admin/products",
        {
          title,
          status: "published",
          options: [{ title: "Tamanho", values: ["M"] }],
          variants: [
            {
              title: "M",
              sku: `${title.toLowerCase().replace(/\W+/g, "-")}-m`,
              options: { Tamanho: "M" },
              manage_inventory: true,
              prices: [{ currency_code: "aoa", amount: 2500 }],
            },
          ],
          ...(salesChannelId ? { sales_channels: [{ id: salesChannelId }] } : {}),
        },
        { ...h(admin), ...ok }
      )
      expect(res.status).toBe(200)
      return res.data.product as { id: string; variants: { id: string }[] }
    }

    beforeAll(async () => {
      const container = getContainer()
      await seedThemes(container)
      const { result } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: "Montra", type: "publishable", created_by: "test" }] },
      })
      publishableKey = result[0].token

      const userA = await createAdmin("dono-a@myshop.test")
      const userB = await createAdmin("dono-b@myshop.test")
      a = await createStore(userA, "Loja A", "loja-a")
      b = await createStore(userB, "Loja B", "loja-b")

      for (const store of [a, b]) {
        await linkSalesChannelsToApiKeyWorkflow(container).run({
          input: { id: result[0].id, add: [store.channelId] },
        })
      }

      // Everything a test reads is created here: the runner snapshots the
      // database after this hook and restores it before every test.
      const created = await api.post(
        "/admin/customers",
        { email: "cliente-a@myshop.test", first_name: "Ana" },
        h(a)
      )
      customerA = created.data.customer.id

      // B's customer registers on B's storefront.
      const email = "cliente-b@myshop.test"
      const reg = await api.post(
        "/auth/customer/emailpass/register",
        { email, password: "Cliente-Pass-123!" },
        ok
      )
      expect(reg.status).toBe(200)
      const sf = storefront(b)
      const me = await api.post(
        "/store/customers",
        { email, first_name: "Bruno" },
        { ...sf, headers: { ...sf.headers, authorization: `Bearer ${reg.data.token}` } }
      )
      expect(me.status).toBe(200)
      customerB = me.data.customer.id
      const orderService = getContainer().resolve(Modules.ORDER)
      const [order] = await orderService.createOrders([
        {
          email: "cliente-a@myshop.test",
          currency_code: "aoa",
          sales_channel_id: a.channelId,
          items: [{ title: "Camisola A", quantity: 1, unit_price: 2500 }],
        },
      ] as never)
      orderA = order.id
    })

    describe("products", () => {
      let productA: { id: string; variants: { id: string }[] }
      let productB: { id: string; variants: { id: string }[] }

      beforeAll(async () => {
        // A tries to put its product in B's channel: it must land in A's.
        productA = await createProduct(a, "Camisola A", b.channelId)
        productB = await createProduct(b, "Camisola B")
      })

      it("pins a new product to the creator's store", async () => {
        const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
        const { data } = await query.graph({
          entity: "product",
          fields: ["id", "sales_channels.id"],
          filters: { id: productA.id },
        })
        const channels = (data[0] as { sales_channels: { id: string }[] }).sales_channels
        expect(channels.map((c) => c.id)).toEqual([a.channelId])
      })

      it("lists only the active store's products in the admin", async () => {
        const listA = await api.get("/admin/products", h(a))
        const listB = await api.get("/admin/products", h(b))
        expect(listA.data.products.map((p: { id: string }) => p.id)).toEqual([productA.id])
        expect(listB.data.products.map((p: { id: string }) => p.id)).toEqual([productB.id])
      })

      it("blocks reading or changing another store's product", async () => {
        expect((await api.get(`/admin/products/${productA.id}`, { ...h(b), ...ok })).status).toBe(404)
        expect(
          (await api.post(`/admin/products/${productA.id}`, { title: "x" }, { ...h(b), ...ok })).status
        ).toBe(404)
        expect((await api.delete(`/admin/products/${productA.id}`, { ...h(b), ...ok })).status).toBe(404)
        expect(
          (await api.get(`/admin/products/${productA.id}/variants`, { ...h(b), ...ok })).status
        ).toBe(404)
      })

      it("shows each storefront only its own products", async () => {
        const shopA = await api.get("/store/products", storefront(a))
        const shopB = await api.get("/store/products", storefront(b))
        expect(shopA.status).toBe(200)
        expect(shopB.status).toBe(200)
        expect(shopA.data.products.map((p: { id: string }) => p.id)).toEqual([productA.id])
        expect(shopB.data.products.map((p: { id: string }) => p.id)).toEqual([productB.id])
        expect((await api.get(`/store/products/${productA.id}`, storefront(a))).status).toBe(200)
        expect((await api.get(`/store/products/${productA.id}`, storefront(b))).status).toBe(404)
      })

      it("opens each store's storefront", async () => {
        for (const store of [a, b]) {
          const res = await api.get("/store/products", storefront(store))
          expect(res.status).toBe(200)
        }
      })

      it("scopes the variant list", async () => {
        const listA = await api.get("/admin/product-variants", h(a))
        const listB = await api.get("/admin/product-variants", h(b))
        const idsA = listA.data.variants.map((v: { id: string }) => v.id)
        const idsB = listB.data.variants.map((v: { id: string }) => v.id)
        expect(idsA).toEqual([productA.variants[0].id])
        expect(idsB).toEqual([productB.variants[0].id])
        // Asking for A's variant by id from B still finds nothing.
        const sneaky = await api.get(
          `/admin/product-variants?id=${productA.variants[0].id}`,
          h(b)
        )
        expect(sneaky.data.variants).toEqual([])
      })

      it("scopes inventory items to the store that sells the variant", async () => {
        const listA = await api.get("/admin/inventory-items", h(a))
        const listB = await api.get("/admin/inventory-items", h(b))
        expect(listA.data.inventory_items).toHaveLength(1)
        expect(listB.data.inventory_items).toHaveLength(1)
        const itemA = listA.data.inventory_items[0].id
        expect(listB.data.inventory_items[0].id).not.toBe(itemA)
        expect((await api.get(`/admin/inventory-items/${itemA}`, { ...h(b), ...ok })).status).toBe(404)
        expect(
          (await api.post(`/admin/inventory-items/${itemA}`, { sku: "roubado" }, { ...h(b), ...ok })).status
        ).toBe(404)
        expect((await api.get(`/admin/inventory-items/${itemA}`, { ...h(a), ...ok })).status).toBe(200)
      })
      it("blocks stock writes and reservations on another store's items", async () => {
        const itemA = (await api.get("/admin/inventory-items", h(a))).data.inventory_items[0].id
        const itemB = (await api.get("/admin/inventory-items", h(b))).data.inventory_items[0].id
        const location = (
          await api.post("/admin/stock-locations", { name: "Armazém B" }, h(b))
        ).data.stock_location.id

        const batchForeign = await api.post(
          "/admin/inventory-items/location-levels/batch",
          { create: [{ inventory_item_id: itemA, location_id: location, stocked_quantity: 5 }] },
          { ...h(b), ...ok }
        )
        expect(batchForeign.status).toBe(404)
        const nestedForeign = await api.post(
          `/admin/inventory-items/${itemA}/location-levels`,
          { location_id: location, stocked_quantity: 5 },
          { ...h(b), ...ok }
        )
        expect(nestedForeign.status).toBe(404)

        const own = await api.post(
          `/admin/inventory-items/${itemB}/location-levels`,
          { location_id: location, stocked_quantity: 5 },
          { ...h(b), ...ok }
        )
        expect(own.status).toBe(200)

        const reserveForeign = await api.post(
          "/admin/reservations",
          { inventory_item_id: itemA, location_id: location, quantity: 1 },
          { ...h(b), ...ok }
        )
        expect(reserveForeign.status).toBe(404)
        const reserved = await api.post(
          "/admin/reservations",
          { inventory_item_id: itemB, location_id: location, quantity: 1 },
          { ...h(b), ...ok }
        )
        expect(reserved.status).toBe(200)
        const reservationId = reserved.data.reservation.id
        expect((await api.get(`/admin/reservations/${reservationId}`, { ...h(a), ...ok })).status).toBe(404)
        expect(
          (await api.post(`/admin/reservations/${reservationId}`, { quantity: 2 }, { ...h(a), ...ok })).status
        ).toBe(404)
        expect((await api.delete(`/admin/reservations/${reservationId}`, { ...h(a), ...ok })).status).toBe(404)
        expect((await api.get("/admin/reservations", h(a))).data.reservations).toEqual([])
      })
    })

    describe("customers", () => {

      it("lists each store's customers only", async () => {
        const listA = await api.get("/admin/customers", h(a))
        const listB = await api.get("/admin/customers", h(b))
        expect(listA.data.customers.map((c: { id: string }) => c.id)).toEqual([customerA])
        expect(listB.data.customers.map((c: { id: string }) => c.id)).toEqual([customerB])
        const sneaky = await api.get(`/admin/customers?id=${customerA}`, h(b))
        expect(sneaky.data.customers).toEqual([])
      })

      it("blocks reading, editing or deleting another store's customer", async () => {
        expect((await api.get(`/admin/customers/${customerA}`, { ...h(b), ...ok })).status).toBe(404)
        expect(
          (await api.post(`/admin/customers/${customerA}`, { first_name: "X" }, { ...h(b), ...ok })).status
        ).toBe(404)
        expect(
          (await api.post(`/admin/customers/${customerA}/addresses`, { city: "Luanda" }, { ...h(b), ...ok }))
            .status
        ).toBe(404)
        expect((await api.delete(`/admin/customers/${customerA}`, { ...h(b), ...ok })).status).toBe(404)
        expect((await api.get(`/admin/customers/${customerA}`, { ...h(a), ...ok })).status).toBe(200)
      })

      it("keeps customer groups per store", async () => {
        const groupA = (await api.post("/admin/customer-groups", { name: "VIP A" }, h(a))).data
          .customer_group.id
        const groupB = (await api.post("/admin/customer-groups", { name: "VIP B" }, h(b))).data
          .customer_group.id
        const listB = await api.get("/admin/customer-groups", h(b))
        expect(listB.data.customer_groups.map((g: { id: string }) => g.id)).toEqual([groupB])
        expect((await api.get(`/admin/customer-groups/${groupA}`, { ...h(b), ...ok })).status).toBe(404)
        // B cannot pull A's customer into its own group.
        const add = await api.post(
          `/admin/customer-groups/${groupB}/customers`,
          { add: [customerA] },
          { ...h(b), ...ok }
        )
        expect(add.status).toBe(404)
        const own = await api.post(
          `/admin/customer-groups/${groupA}/customers`,
          { add: [customerA] },
          { ...h(a), ...ok }
        )
        expect(own.status).toBe(200)
      })
    })

    describe("orders and returns", () => {

      it("hides another store's order", async () => {
        expect((await api.get(`/admin/orders/${orderA}`, { ...h(b), ...ok })).status).toBe(404)
        expect((await api.get(`/admin/orders/${orderA}`, { ...h(a), ...ok })).status).toBe(200)
        const listB = await api.get("/admin/orders", h(b))
        expect(listB.data.orders).toEqual([])
      })

      it("blocks claims, exchanges and order edits on another store's order", async () => {
        for (const path of ["/admin/claims", "/admin/exchanges"]) {
          const body = path === "/admin/claims" ? { order_id: orderA, type: "refund" } : { order_id: orderA }
          expect((await api.post(path, body, { ...h(b), ...ok })).status).toBe(404)
          const list = await api.get(`${path}?order_id=${orderA}`, { ...h(b), ...ok })
          expect(list.status).toBe(200)
          expect(list.data[path === "/admin/claims" ? "claims" : "exchanges"]).toEqual([])
        }
        expect(
          (await api.post("/admin/order-edits", { order_id: orderA }, { ...h(b), ...ok })).status
        ).toBe(404)
        expect((await api.get(`/admin/orders/${orderA}/changes`, { ...h(b), ...ok })).status).toBe(404)
      })

      it("keeps returns with the store of their order", async () => {
        const fromB = await api.post("/admin/returns", { order_id: orderA }, { ...h(b), ...ok })
        expect(fromB.status).toBe(404)

        const fromA = await api.post("/admin/returns", { order_id: orderA }, { ...h(a), ...ok })
        expect(fromA.status).toBe(200)
        const returnId = fromA.data.return.id

        const listA = await api.get("/admin/returns", h(a))
        const listB = await api.get("/admin/returns", h(b))
        expect(listA.data.returns.map((r: { id: string }) => r.id)).toContain(returnId)
        expect(listB.data.returns).toEqual([])
        expect((await api.get(`/admin/returns/${returnId}`, { ...h(b), ...ok })).status).toBe(404)
        expect(
          (await api.post(`/admin/returns/${returnId}/cancel`, {}, { ...h(b), ...ok })).status
        ).toBe(404)
        expect((await api.get(`/admin/returns/${returnId}`, { ...h(a), ...ok })).status).toBe(200)
      })
    })

    describe("store deletion", () => {
      it("does not let one account delete another account's store", async () => {
        const res = await api.delete(`/admin/mystore/stores/${a.storeId}`, { ...h(b), ...ok })
        expect([403, 404]).toContain(res.status)
        expect((await api.get(`/admin/customers/${customerA}`, { ...h(a), ...ok })).status).toBe(200)
      })

      it("removes the store's own customers and nobody else's", async () => {
        const res = await api.delete(`/admin/mystore/stores/${b.storeId}`, { ...h(b), ...ok })
        expect(res.status).toBe(200)
        const customers = getContainer().resolve(Modules.CUSTOMER)
        expect(await customers.listCustomers({ id: [customerB] })).toEqual([])
        expect(await customers.listCustomers({ id: [customerA] })).toHaveLength(1)
        expect((await api.get("/store/products", storefront(a))).data.products).toHaveLength(1)
      })
    })
  },
})
