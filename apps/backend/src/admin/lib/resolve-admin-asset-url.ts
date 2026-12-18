export function resolveAdminAssetUrl(
  url: string | null | undefined,
  bundledAssets: Record<string, string>,
  storefrontBaseUrl = "http://localhost:3000"
): string | null {
  const trimmed = typeof url === "string" ? url.trim() : ""
  if (!trimmed) {
    return null
  }

  if (
    /^javascript:/i.test(trimmed) ||
    /^vbscript:/i.test(trimmed) ||
    /^data:text\/html/i.test(trimmed)
  ) {
    return null
  }

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    const cleanPath = trimmed.split(/[?#]/)[0]
    if (bundledAssets[cleanPath]) {
      return bundledAssets[cleanPath]
    }
    const base = storefrontBaseUrl.trim().replace(/\/+$/, "")
    return base ? `${base}${trimmed}` : trimmed
  }

  return null
}

export function createNextUniqueNavLink(
  existingLinks: ReadonlyArray<{ label: string; href: string }>,
  baseLabel = "Coleção",
  defaultHref = "/mystore"
): { label: string; href: string } {
  const existingLabels = new Set(
    existingLinks.map((item) => item.label.trim().toLowerCase())
  )
  if (!existingLabels.has(baseLabel.toLowerCase())) {
    return { label: baseLabel, href: defaultHref }
  }

  let suffix = 2
  while (suffix < 50) {
    const candidate = `${baseLabel} ${suffix}`
    if (!existingLabels.has(candidate.toLowerCase())) {
      return { label: candidate, href: defaultHref }
    }
    suffix += 1
  }

  return { label: `${baseLabel} ${existingLinks.length + 1}`, href: defaultHref }
}
