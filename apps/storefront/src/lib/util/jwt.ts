function decodeBase64Url(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/")
    const padLength = (4 - (normalized.length % 4)) % 4
    const padded = normalized + "=".repeat(padLength)

    if (typeof atob === "function") {
      const binary = atob(padded)
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
      return new TextDecoder().decode(bytes)
    }
    return null
  } catch {
    return null
  }
}

/**
 * Checks whether a token is a JWT with a numeric `exp` claim strictly in the past.
 * Non-JWT or exp-less tokens return `false` so backend remains the source of truth.
 */
export function isJwtExpired(
  token: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (typeof token !== "string") return false
  const trimmed = token.trim()
  if (!trimmed) return false

  const parts = trimmed.split(".")
  if (parts.length !== 3 || !parts[1]) return false

  const decoded = decodeBase64Url(parts[1])
  if (!decoded) return false

  try {
    const payload = JSON.parse(decoded) as { exp?: unknown }
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
      return false
    }
    return payload.exp * 1000 <= nowMs
  } catch {
    return false
  }
}
