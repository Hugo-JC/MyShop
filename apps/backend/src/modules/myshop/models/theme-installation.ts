import { model } from "@medusajs/framework/utils"

const ThemeInstallation = model.define("theme_installation", {
  id: model.id().primaryKey(),
  store_id: model.text().unique(),
  theme_id: model.text(),
  theme_version: model.text(),
  status: model.enum(["active", "suspended"]).default("active"),
  schema_version: model.text().default("1.0.0"),
  published_revision: model.number().default(1),
  settings_json: model.json(),
  draft_settings_json: model.json(),
  sections_json: model.json(),
  draft_sections_json: model.json(),
  validation_report: model.json().nullable(),
})

export default ThemeInstallation
