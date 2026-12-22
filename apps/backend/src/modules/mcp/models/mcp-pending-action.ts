import { model } from "@medusajs/framework/utils"

export const McpPendingAction = model.define("mcp_pending_action", {
  id: model.id().primaryKey(),
  grant_id: model.text(),
  store_id: model.text().nullable(),
  requested_by_user_id: model.text(),
  client_id: model.text(),
  tool_name: model.text(),
  risk_category: model
    .enum(["delete", "finance", "theme_publish", "discount_high", "bulk_mutation", "store_admin"])
    .default("delete"),
  impact_summary: model.text(),
  payload_json: model.json(),
  payload_hash: model.text(),
  status: model
    .enum(["pending", "approved", "executed", "rejected", "expired", "failed"])
    .default("pending"),
  expires_at: model.dateTime(),
  decided_by_user_id: model.text().nullable(),
  decided_at: model.dateTime().nullable(),
  execution_result_json: model.json().nullable(),
})
