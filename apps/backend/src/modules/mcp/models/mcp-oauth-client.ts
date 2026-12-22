import { model } from "@medusajs/framework/utils"

export const McpOauthClient = model.define("mcp_oauth_client", {
  id: model.id().primaryKey(),
  client_id: model.text(),
  registration_type: model.enum(["cimd", "dcr", "static"]).default("dcr"),
  client_name: model.text(),
  redirect_uris: model.json(),
  logo_uri: model.text().nullable(),
  client_uri: model.text().nullable(),
  metadata_fetched_at: model.dateTime().nullable(),
  is_blocked: model.boolean().default(false),
})
