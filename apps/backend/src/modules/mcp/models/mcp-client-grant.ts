import { model } from "@medusajs/framework/utils"

export const McpClientGrant = model.define("mcp_client_grant", {
  id: model.id().primaryKey(),
  grant_type: model.enum(["oauth", "pat"]).default("oauth"),
  owner_user_id: model.text(),
  client_id: model.text(),
  label: model.text().nullable(),
  token_prefix: model.text().nullable(),
  token_hash: model.text().nullable(),
  refresh_token_hash: model.text().nullable(),
  refresh_family_id: model.text().nullable(),
  scopes: model.json(),
  allowed_store_mode: model
    .enum(["all_authorized", "selected"])
    .default("selected"),
  allowed_store_ids: model.json().nullable(),
  active_store_id: model.text().nullable(),
  expires_at: model.dateTime().nullable(),
  last_used_at: model.dateTime().nullable(),
  revoked_at: model.dateTime().nullable(),
  revoked_by: model.text().nullable(),
  revoke_reason: model.text().nullable(),
})
