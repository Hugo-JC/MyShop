import { model } from "@medusajs/framework/utils"

const ThemePublication = model.define("theme_publication", {
  id: model.id().primaryKey(),
  store_id: model.text(),
  installation_id: model.text(),
  publication_number: model.number(),
  theme_id: model.text(),
  theme_version: model.text(),
  settings_snapshot: model.json(),
  sections_snapshot: model.json(),
  validation_report: model.json(),
  published_by: model.text().default("system"),
  published_at: model.dateTime(),
})

export default ThemePublication
