import { refreshThemePalette } from "../theme-palette-refresh"

describe("refreshThemePalette", () => {
  it("swaps colours that are still the old default", () => {
    const { settings, changed } = refreshThemePalette("sky-blue", {
      tokens: { accent_primary: "#2563eb", fg_primary: "#0F172A" },
    })
    expect(changed).toEqual(["fg_primary", "accent_primary"])
    expect((settings as any).tokens.accent_primary).toBe("#2F5FD0")
  })

  it("keeps colours the merchant customised", () => {
    const { settings, changed } = refreshThemePalette("sky-blue", {
      tokens: { accent_primary: "#FF0066", fg_primary: "#0F172A" },
    })
    expect(changed).toEqual(["fg_primary"])
    expect((settings as any).tokens.accent_primary).toBe("#FF0066")
  })

  it("ignores unknown themes and empty settings", () => {
    expect(refreshThemePalette("custom", { tokens: {} }).changed).toEqual([])
    expect(refreshThemePalette("sky-blue", null).changed).toEqual([])
  })
})
