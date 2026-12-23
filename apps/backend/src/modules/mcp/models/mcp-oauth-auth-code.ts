import { model } from "@medusajs/framework/utils"

export const McpOauthAuthCode = model.define("mcp_oauth_auth_code", {
  id: model.id().primaryKey(),
  code_hash: model.text(),
  client_id: model.text(),
  user_id: model.text(),
  redirect_uri: model.text(),
  code_challenge: model.text(),
  resource: model.text(),
  scopes: model.json(),
  allowed_store_ids: model.json(),
  expires_at: model.dateTime(),
  consumed_at: model.dateTime().nullable(),
})
