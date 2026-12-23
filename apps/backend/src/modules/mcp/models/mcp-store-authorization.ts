import { model } from "@medusajs/framework/utils"

export const McpStoreAuthorization = model.define("mcp_store_authorization", {
  id: model.id().primaryKey(),
  store_id: model.text(),
  enabled: model.boolean().default(false),
  access_mode: model.enum(["full", "read_only", "disabled"]).default("disabled"),
  allowed_domains: model.json().nullable(),
  max_bulk_items: model.number().default(25),
  max_discount_percent_auto: model.number().default(20),
  require_approval_for_publish: model.boolean().default(true),
  require_approval_for_delete: model.boolean().default(true),
  require_approval_for_finance: model.boolean().default(true),
  updated_by: model.text().nullable(),
})
