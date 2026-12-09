import { model } from "@medusajs/framework/utils"

const StoreDomain = model.define("store_domain", {
  id: model.id().primaryKey(),
  store_id: model.text(),
  hostname: model.text().unique(),
  is_primary: model.boolean().default(true),
  verification_status: model
    .enum(["pending", "verified", "failed"])
    .default("verified"),
})

export default StoreDomain
