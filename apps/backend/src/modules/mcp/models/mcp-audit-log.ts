import { model } from "@medusajs/framework/utils"

export const McpAuditLog = model.define("mcp_audit_log", {
  id: model.id().primaryKey(),
  correlation_id: model.text(),
  grant_id: model.text().nullable(),
  owner_user_id: model.text().nullable(),
  client_id: model.text().nullable(),
  store_id: model.text().nullable(),
  store_slug: model.text().nullable(),
  tool_name: model.text(),
  action_kind: model
    .enum(["read", "write", "approval_request", "approval_exec", "context_switch", "auth", "admin"])
    .default("read"),
  decision: model
    .enum([
      "allowed",
      "pending_approval",
      "blocked_policy",
      "blocked_store_revoked",
      "blocked_scope",
      "rate_limited",
      "error",
    ])
    .default("allowed"),
  sanitized_args: model.json().nullable(),
  result_summary: model.text().nullable(),
  duration_ms: model.number().default(0),
  ip_hash: model.text().nullable(),
})
