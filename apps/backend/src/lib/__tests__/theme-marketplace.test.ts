import assert from "node:assert/strict"
import test from "node:test"
import {
  buildMarketplaceItems,
  formatAoaPriceLabel,
  getMarketplaceEntry,
  MARKETPLACE_DEFAULT_CREATOR,
  PHASE_ONE_FREE_PRICE_AOA,
  THEME_MARKETPLACE_CATALOG,
} from "../theme-marketplace-catalog"

test("central marketplace catalog defaults to Hugo J.S Capolo and 0 Kz Phase 1 pricing", () => {
  assert.equal(MARKETPLACE_DEFAULT_CREATOR, "Hugo J.S Capolo")
  assert.equal(PHASE_ONE_FREE_PRICE_AOA, 0)
  assert.ok(THEME_MARKETPLACE_CATALOG.length >= 3)

  for (const item of THEME_MARKETPLACE_CATALOG) {
    assert.equal(item.creator_name, "Hugo J.S Capolo")
    assert.equal(item.price_aoa, 0)
    assert.equal(item.is_free, true)
    assert.equal(item.billing_mode, "phase_1_free")
    assert.ok(item.cover_image.startsWith("/images/themes/"))
    assert.ok(item.future_price_aoa > 0)
  }

  assert.equal(getMarketplaceEntry("sky-blue")?.name, "Sky Blue")
  assert.equal(formatAoaPriceLabel(0, true), "0 Kz · Gratuito")
  assert.ok(formatAoaPriceLabel(24500, false).includes("Kz"))
})

test("buildMarketplaceItems merges DB releases and tracks active installed theme", () => {
  const items = buildMarketplaceItems(
    [
      {
        id: "rel_1",
        theme_id: "sky-blue",
        version: "1.2.0",
        name: "Sky Blue",
        description: "Versão otimizada",
        release_status: "published",
      },
      {
        id: "rel_custom",
        theme_id: "luanda-gold",
        version: "1.0.0",
        name: "Luanda Gold",
        release_status: "published",
      },
    ],
    "sky-blue"
  )

  const sky = items.find((i) => i.theme_id === "sky-blue")
  assert.ok(sky)
  assert.equal(sky.installed_on_active_store, true)
  assert.equal(sky.version, "1.2.0")
  assert.equal(sky.price_formatted, "0 Kz · Gratuito")
  assert.equal(sky.creator_name, "Hugo J.S Capolo")

  const obsidian = items.find((i) => i.theme_id === "obsidian-noir")
  assert.equal(obsidian?.installed_on_active_store, false)

  const custom = items.find((i) => i.theme_id === "luanda-gold")
  assert.ok(custom)
  assert.equal(custom.creator_name, "Hugo J.S Capolo")
  assert.equal(custom.price_aoa, 0)
})
