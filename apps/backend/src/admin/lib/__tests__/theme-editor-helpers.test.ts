import assert from "node:assert/strict"
import test from "node:test"
import {
  canRedoHistory,
  canUndoHistory,
  computeContrastRatioPreview,
  createHistoryState,
  isSectionStructurallyLocked,
  isValidRelativeRouteInput,
  moveSecondarySection,
  normalizeThemeSections,
  pushHistoryState,
  redoHistoryState,
  toggleThemeSectionEnabled,
  undoHistoryState,
  updateThemeSectionSettings,
} from "../theme-editor-helpers"

test("normalizeThemeSections enforces hero_banner then featured_collections order and supplies defaults", () => {
  const normalized = normalizeThemeSections({
    items: [
      {
        id: "sec_brand_story",
        type: "brand_story",
        enabled: false,
        settings: { alignment: "centered" },
      },
      {
        id: "sec_featured_collections",
        type: "featured_collections",
        enabled: false,
        settings: { columns: 4 },
      },
    ],
  })

  assert.equal(normalized.length, 3)
  assert.equal(normalized[0].type, "hero_banner")
  assert.equal(normalized[0].enabled, true)
  assert.equal(normalized[1].type, "featured_collections")
  assert.equal(normalized[1].enabled, true)
  assert.equal(normalized[1].settings.columns, 4)
  assert.equal(normalized[1].settings.max_collections, 3)
  assert.equal(normalized[2].type, "brand_story")
  assert.equal(normalized[2].enabled, false)
  assert.equal(normalized[2].settings.alignment, "centered")
})

test("toggleThemeSectionEnabled keeps structurally locked sections enabled and toggles optional ones", () => {
  const base = normalizeThemeSections(null)

  const afterHeroAttempt = toggleThemeSectionEnabled(base, "sec_hero_main", false)
  assert.equal(afterHeroAttempt[0].enabled, true)
  assert.equal(isSectionStructurallyLocked("hero_banner"), true)
  assert.equal(isSectionStructurallyLocked("brand_story"), false)

  const afterStoryDisable = toggleThemeSectionEnabled(
    afterHeroAttempt,
    "sec_brand_story",
    false
  )
  assert.equal(afterStoryDisable[2].enabled, false)
})

test("updateThemeSectionSettings updates target section immutably", () => {
  const base = normalizeThemeSections(null)
  const next = updateThemeSectionSettings(base, "sec_featured_collections", {
    max_collections: 6,
    columns: 2,
  })

  assert.equal(next[1].settings.max_collections, 6)
  assert.equal(next[1].settings.columns, 2)
  assert.equal(base[1].settings.max_collections, 3)
})

test("moveSecondarySection never moves locked indices", () => {
  const base = normalizeThemeSections(null)
  const unchanged = moveSecondarySection(base, "sec_brand_story", "up")
  assert.deepEqual(
    unchanged.map((s) => s.type),
    ["hero_banner", "featured_collections", "brand_story"]
  )
})

test("computeContrastRatioPreview computes accurate WCAG AA ratios", () => {
  assert.equal(computeContrastRatioPreview("#111827", "#FFFFFF"), 17.74)
  assert.equal(computeContrastRatioPreview("#FFFFFF", "#FFFFFF"), 1)
  assert.equal(computeContrastRatioPreview("invalid", "#FFFFFF"), null)
})

test("isValidRelativeRouteInput accepts safe internal paths and rejects protocol-relative or external schemes", () => {
  assert.equal(isValidRelativeRouteInput("/store"), true)
  assert.equal(isValidRelativeRouteInput("//evil.com"), false)
  assert.equal(isValidRelativeRouteInput("https://example.com"), false)
})

test("session history helpers support push, undo, redo, and clear future on branch", () => {
  const initial = createHistoryState("v0")
  assert.equal(canUndoHistory(initial), false)
  assert.equal(canRedoHistory(initial), false)

  const afterV1 = pushHistoryState(initial, "v1")
  const afterV2 = pushHistoryState(afterV1, "v2")
  assert.equal(afterV2.present, "v2")
  assert.equal(canUndoHistory(afterV2), true)
  assert.equal(canRedoHistory(afterV2), false)

  const undone = undoHistoryState(afterV2)
  assert.equal(undone.present, "v1")
  assert.equal(canRedoHistory(undone), true)

  const redone = redoHistoryState(undone)
  assert.equal(redone.present, "v2")

  const branched = pushHistoryState(undone, "v2-alt")
  assert.equal(branched.present, "v2-alt")
  assert.equal(canRedoHistory(branched), false)
  assert.deepEqual(branched.past, ["v0", "v1"])
})

test("pushHistoryState respects maxEntries cap", () => {
  let state = createHistoryState(0)
  for (let i = 1; i <= 5; i += 1) {
    state = pushHistoryState(state, i, 3)
  }
  assert.equal(state.present, 5)
  assert.deepEqual(state.past, [2, 3, 4])
})
