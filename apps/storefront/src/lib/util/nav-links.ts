export type NavLinkItem = {
  label: string
  href: string
}

export function buildNavLinkKey(link: NavLinkItem, index: number): string {
  return `${link.label}-${link.href}-${index}`
}

export function createNextUniqueNavLink(
  existingLinks: ReadonlyArray<NavLinkItem>,
  baseLabel = "Coleção",
  defaultHref = "/mystore"
): NavLinkItem {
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
