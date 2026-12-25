import test from "node:test"
import assert from "node:assert/strict"
import { DEFAULT_SECTIONS } from "../../contracts"
import { validateMindshopTheme } from "../../validator"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "../obsidian-noir"

test("Obsidian Noir keeps a pure monochrome palette, square gallery corners and full validation score", () => {
  const result = validateMindshopTheme(
    OBSIDIAN_NOIR_DEFAULT_SETTINGS,
    DEFAULT_SECTIONS
  )

  assert.equal(result.valid, true)
  assert.equal(result.report.is_valid, true)
  assert.equal(result.report.score, 100)
  assert.equal(OBSIDIAN_NOIR_DEFAULT_SETTINGS.tokens.border_radius_px, 0)
  assert.equal(OBSIDIAN_NOIR_DEFAULT_SETTINGS.tokens.bg_canvas, "#FFFFFF")
  assert.equal(OBSIDIAN_NOIR_DEFAULT_SETTINGS.tokens.fg_primary, "#0A0A0A")
  assert.equal(OBSIDIAN_NOIR_DEFAULT_SETTINGS.tokens.accent_primary, "#0A0A0A")
})
