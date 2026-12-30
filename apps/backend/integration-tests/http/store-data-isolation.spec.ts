import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { seedThemes } from "../../src/modules/myshop/seed-themes"
import cleanupOrphanStoreData from "../../src/scripts/cleanup-orphan-store-data"

/**
 * Per-store catalog data: SKUs, tags, types, collections, categories and
 * uploaded images belong to one store. Two accounts, two stores, real DB.
 * Runs with local disk storage by default; set TIGRIS_* to run it against an
 * S3-compatible bucket (the image tests then go through the /media proxy).
 */

jest.setTimeout(240 * 1000)

type Admin = { token: string; userId: string; storeId: string; channelId: string; slug: string }

// 1×1 transparent PNG
const PNG_1PX =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    let a: Admin
    let b: Admin
    const ok = { validateStatus: () => true }
    const h = (admin: Admin) => ({ headers: { authorization: `Bearer ${admin.token}` }, ...ok })

    async function createAdmin(email: string) {
      const container = getContainer()
      const password = "Sup3r-Secret-Pass!"
      const reg = await api.post("/auth/user/emailpass/register", { email, password }, ok)
      expect(reg.status).toBe(200)
      const [user] = await container.resolve(Modules.USER).createUsers([{ email }])
      const auth = container.resolve(Modules.AUTH)
      const [identity] = await auth.listAuthIdentities({
        provider_identities: { entity_id: email },
      } as never)
      await auth.updateAuthIdentities({ id: identity.id, app_metadata: { user_id: user.id } })
      const login = await api.post("/auth/user/emailpass", { email, password }, ok)
      return { token: login.data.token as string, userId: user.id }
    }

    async function createStore(admin: { token: string; userId: string }, name: string, slug: string) {
      const headers = { headers: { authorization: `Bearer ${admin.token}` }, ...ok }
      const res = await api.post(
        "/admin/mystore/stores",
        { name, slug, primary_domain: `${slug}.myshop.test` },
        headers
      )
      if (res.status !== 200) throw new Error(`store: ${res.status} ${JSON.stringify(res.data)}`)
      const storeId = res.data.store.id as string
      await api.post("/admin/mystore/active-store", { store_id: storeId }, headers)
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({
        entity: "myshop_store",
        fields: ["id", "sales_channel_id"],
        filters: { id: storeId },
      })
      return { ...admin, storeId, slug, channelId: (data[0] as any).sales_channel_id as string }
    }

    function nativeProduct(title: string, sku: string, extra: Record<string, unknown> = {}) {
      return {
        title,
        status: "published",
        options: [{ title: "Tamanho", values: ["M"] }],
        variants: [
          {
            title: "M",
            sku,
            options: { Tamanho: "M" },
            manage_inventory: true,
            prices: [{ currency_code: "aoa", amount: 2500 }],
          },
        ],
        ...extra,
      }
    }

    beforeAll(async () => {
      await seedThemes(getContainer())
      a = await createStore(await createAdmin("dono-a@myshop.test"), "Loja A", "loja-a")
      b = await createStore(await createAdmin("dono-b@myshop.test"), "Loja B", "loja-b")
    })

    describe("SKUs", () => {
      it("lets two stores use the same SKU (native admin)", async () => {
        const ra = await api.post("/admin/products", nativeProduct("Camisa A", "CAMISA-M"), h(a))
        expect(ra.status).toBe(200)
        const rb = await api.post("/admin/products", nativeProduct("Camisa B", "CAMISA-M"), h(b))
        expect(rb.status).toBe(200)
        expect(ra.data.product.variants[0].sku).toBe("CAMISA-M")
        expect(rb.data.product.variants[0].sku).toBe("CAMISA-M")
      })

      it("rejects a duplicate SKU inside the same store", async () => {
        await api.post("/admin/products", nativeProduct("Calça A", "CALCA-M"), h(a))
        const dup = await api.post("/admin/products", nativeProduct("Calça A2", "CALCA-M"), h(a))
        expect(dup.status).toBeGreaterThanOrEqual(400)
      })

      it("lets two stores use the same SKU (MyShop product form)", async () => {
        const body = (s: Admin) => ({ store_id: s.storeId, title: "Boné", sku: "BONE-01", price_aoa: 1000 })
        expect((await api.post("/admin/mystore/products", body(a), h(a))).status).toBeLessThan(300)
        expect((await api.post("/admin/mystore/products", body(b), h(b))).status).toBeLessThan(300)
      })

      it("never shows another store's SKU in variant or inventory search", async () => {
        await api.post("/admin/products", nativeProduct("Meia A", "MEIA-SO-A"), h(a))
        const v = await api.get("/admin/product-variants?q=MEIA-SO-A", h(b))
        expect(v.status).toBe(200)
        expect(v.data.variants).toHaveLength(0)
        const inv = await api.get("/admin/inventory-items?q=MEIA-SO-A", h(b))
        expect(inv.status).toBe(200)
        expect(inv.data.inventory_items).toHaveLength(0)
      })
    })

    describe("tags, types, collections and categories", () => {
      it("keeps each store's taxonomies to itself and allows the same names", async () => {
        const mk = async (s: Admin) => ({
          tag: await api.post("/admin/product-tags", { value: "Verão" }, h(s)),
          type: await api.post("/admin/product-types", { value: "Roupa" }, h(s)),
          col: await api.post("/admin/collections", { title: "Novidades" }, h(s)),
          cat: await api.post("/admin/product-categories", { name: "Homem", is_active: true }, h(s)),
        })
        const ca = await mk(a)
        const cb = await mk(b)
        for (const r of [...Object.values(ca), ...Object.values(cb)]) expect(r.status).toBe(200)

        const lists = await Promise.all([
          api.get("/admin/product-tags", h(b)),
          api.get("/admin/product-types", h(b)),
          api.get("/admin/collections", h(b)),
          api.get("/admin/product-categories", h(b)),
        ])
        const ids = lists.flatMap((l) =>
          (l.data.product_tags ?? l.data.product_types ?? l.data.collections ?? l.data.product_categories ?? []).map(
            (x: { id: string }) => x.id
          )
        )
        expect(ids).not.toContain(ca.tag.data.product_tag.id)
        expect(ids).not.toContain(ca.type.data.product_type.id)
        expect(ids).not.toContain(ca.col.data.collection.id)
        expect(ids).not.toContain(ca.cat.data.product_category.id)
        expect(cb.tag.data.product_tag.value).toBe("Verão")

        expect((await api.get(`/admin/product-tags/${ca.tag.data.product_tag.id}`, h(b))).status).toBe(404)
        expect((await api.post(`/admin/collections/${ca.col.data.collection.id}`, { title: "x" }, h(b))).status).toBe(404)
      })

      it("deletes the store's tags, types, collections, categories, products and SKUs with the store", async () => {
        const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
        const tag = (await api.post("/admin/product-tags", { value: "Só A" }, h(a))).data.product_tag
        const type = (await api.post("/admin/product-types", { value: "Tipo A" }, h(a))).data.product_type
        const col = (await api.post("/admin/collections", { title: "Coleção A" }, h(a))).data.collection
        const cat = (await api.post("/admin/product-categories", { name: "Cat A" }, h(a))).data.product_category
        const lonelyTag = (await api.post("/admin/product-tags", { value: "Sem produtos" }, h(a))).data.product_tag
        const p = await api.post(
          "/admin/products",
          nativeProduct("Casaco A", "CASACO-A", {
            tags: [{ id: tag.id }],
            type_id: type.id,
            collection_id: col.id,
            categories: [{ id: cat.id }],
          }),
          h(a)
        )
        expect(p.status).toBe(200)
        const form = await api.post(
          "/admin/mystore/products",
          { store_id: a.storeId, title: "Gorro A", sku: "GORRO-A", product_type: "Acessórios A", collection_title: "Inverno A", tags: ["frio-a"] },
          h(a)
        )
        expect(form.status).toBeLessThan(300)
        const bTag = (await api.post("/admin/product-tags", { value: "Fica B" }, h(b))).data.product_tag

        const del = await api.delete(`/admin/mystore/stores/${a.storeId}`, h(a))
        expect(del.status).toBeLessThan(300)

        const owned = async (entity: string) => {
          const { data } = await query.graph({ entity, fields: ["id", "metadata"] })
          return (data as any[]).filter((t) => t.metadata?.myshop_store_id === a.storeId)
        }
        const byIds = async (entity: string, ids: string[]) => {
          const { data } = await query.graph({ entity, fields: ["id"], filters: { id: ids } })
          return data as unknown[]
        }
        expect(await byIds("product_tag", [tag.id, lonelyTag.id])).toHaveLength(0)
        expect(await byIds("product_type", [type.id])).toHaveLength(0)
        expect(await byIds("product_collection", [col.id])).toHaveLength(0)
        expect(await byIds("product_category", [cat.id])).toHaveLength(0)
        expect(await byIds("product", [p.data.product.id])).toHaveLength(0)
        for (const e of ["product_tag", "product_type", "product_collection", "product_category", "product"]) {
          expect(await owned(e)).toHaveLength(0)
        }
        const { data: inv } = await query.graph({ entity: "inventory_item", fields: ["id", "sku"] })
        expect((inv as any[]).filter((i) => /CASACO-A|GORRO-A/.test(i.sku ?? ""))).toHaveLength(0)

        expect(await byIds("product_tag", [bTag.id])).toHaveLength(1)
        const reuse = await api.post("/admin/products", nativeProduct("Casaco B", "CASACO-A"), h(b))
        expect(reuse.status).toBe(200)
      })
    })

    describe("images", () => {
      it("serves an uploaded product image right after upload", async () => {
        const up = await api.post(
          "/admin/mystore/uploads",
          { filename: "foto.png", mime_type: "image/png", content_base64: PNG_1PX, store_slug: a.slug, folder: "products" },
          h(a)
        )
        expect(up.status).toBe(201)
        const url = new URL(up.data.url, "http://localhost:9000")
        const img = await api.get(url.pathname, { ...ok, responseType: "arraybuffer" })
        expect(img.status).toBe(200)
        expect(String(img.headers["content-type"])).toContain("image/png")
      })

      it("serves an image uploaded through the native product editor", async () => {
        const form = new FormData()
        form.append("files", new Blob([Buffer.from(PNG_1PX, "base64")], { type: "image/png" }), "nativa.png")
        const up = await api.post("/admin/uploads", form, h(a))
        expect(up.status).toBe(200)
        const url = new URL(up.data.files[0].url, "http://localhost:9000")
        const img = await api.get(url.pathname, { ...ok, responseType: "arraybuffer" })
        expect(img.status).toBe(200)
      })

      it("keeps the image on the product and in the storefront payload", async () => {
        const up = await api.post(
          "/admin/mystore/uploads",
          { filename: "capa.png", mime_type: "image/png", content_base64: PNG_1PX, store_slug: a.slug, folder: "products" },
          h(a)
        )
        const created = await api.post(
          "/admin/mystore/products",
          { store_id: a.storeId, title: "Mala A", status: "published", thumbnail: up.data.url, images: [up.data.url], price_aoa: 900 },
          h(a)
        )
        expect(created.status).toBeLessThan(300)
        const product = created.data.product
        const src = product.thumbnail ?? product.images?.[0]?.url
        expect(src).toBeTruthy()
        const img = await api.get(new URL(src, "http://localhost:9000").pathname, { ...ok, responseType: "arraybuffer" })
        expect(img.status).toBe(200)
      })
    })
    describe("data left by stores deleted with older versions", () => {
      it("cleans it up without touching live stores", async () => {
        const container = getContainer()
        const product = container.resolve(Modules.PRODUCT)
        const inventory = container.resolve(Modules.INVENTORY)
        const gone = { myshop_store_id: "mstore_apagada", myshop_store_slug: "apagada" }
        const [staleTag] = await product.createProductTags([{ value: "velha", metadata: gone } as never])
        const [staleType] = await product.createProductTypes([{ value: "velho", metadata: gone }])
        const [staleCol] = await product.createProductCollections([{ title: "Velha", handle: "velha", metadata: gone }])
        const [unusedTag] = await product.createProductTags([{ value: "sem-dono" }])
        const [staleProduct] = await product.createProducts([
          { title: "Velho", metadata: gone, options: [{ title: "T", values: ["U"] }], variants: [{ title: "U", sku: "VELHO-1", options: { T: "U" } }] },
        ])
        const [staleItem] = await inventory.createInventoryItems([{ sku: "SKU-PRESO" }])
        const live = (await api.post("/admin/product-tags", { value: "Viva" }, h(b))).data.product_tag

        await cleanupOrphanStoreData({ container, args: ["apply"] } as never)

        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const count = async (entity: string, id: string) =>
          ((await query.graph({ entity, fields: ["id"], filters: { id } })).data ?? []).length
        expect(await count("product_tag", staleTag.id)).toBe(0)
        expect(await count("product_tag", unusedTag.id)).toBe(0)
        expect(await count("product_type", staleType.id)).toBe(0)
        expect(await count("product_collection", staleCol.id)).toBe(0)
        expect(await count("product", staleProduct.id)).toBe(0)
        expect(await count("inventory_item", staleItem.id)).toBe(0)
        expect(await count("product_tag", live.id)).toBe(1)
        // The SKUs those rows held are free again.
        expect((await api.post("/admin/products", nativeProduct("Novo", "SKU-PRESO"), h(b))).status).toBe(200)
      })
    })
  },
})
