import { model } from "@medusajs/framework/utils"

const MyshopStore = model.define("myshop_store", {
  id: model.id().primaryKey(),
  name: model.text(),
  slug: model.text().unique(),
  status: model.enum(["active", "suspended"]).default("active"),
  primary_domain: model.text().unique(),
  medusa_store_id: model.text().nullable(),
  sales_channel_id: model.text().nullable(),
  default_country_code: model.text().default("dk"),
  // Admin user (Medusa `user.id`) that owns the store. Nullable only for
  // legacy rows created before ownership existed; see
  // migration-scripts/assign-store-owners.ts.
  owner_user_id: model.text().nullable(),
})

export default MyshopStore
