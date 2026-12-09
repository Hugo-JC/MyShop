import { model } from "@medusajs/framework/utils"

const MyshopStore = model.define("myshop_store", {
  id: model.id().primaryKey(),
  name: model.text(),
  slug: model.text().unique(),
  status: model.enum(["active", "suspended"]).default("active"),
  primary_domain: model.text().unique(),
  medusa_store_id: model.text().nullable(),
  sales_channel_id: model.text().nullable(),
})

export default MyshopStore
