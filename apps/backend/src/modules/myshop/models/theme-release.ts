import { model } from "@medusajs/framework/utils"

const ThemeRelease = model.define("theme_release", {
  id: model.id().primaryKey(),
  theme_id: model.text(),
  version: model.text(),
  name: model.text(),
  description: model.text().nullable(),
  engine_api_version: model.text().default("1.0"),
  release_status: model
    .enum(["draft", "published", "archived"])
    .default("published"),
  manifest: model.json(),
  default_settings: model.json(),
  default_sections: model.json(),
})

export default ThemeRelease
