import crypto from "crypto"

export function computeWeakEtag(
  parts: Array<string | number | boolean | null | undefined | Record<string, unknown> | unknown[]>
): string {
  const hash = crypto.createHash("sha256")
  for (const part of parts) {
    if (part === null || part === undefined) {
      hash.update("null|")
    } else if (typeof part === "object") {
      hash.update(JSON.stringify(part))
      hash.update("|")
    } else {
      hash.update(String(part))
      hash.update("|")
    }
  }
  return `W/"${hash.digest("base64url").slice(0, 22)}"`
}

export function buildThemeCacheControl(isDraft: boolean): string {
  return isDraft
    ? "private, no-store, max-age=0"
    : "public, max-age=0, must-revalidate"
}

export function matchesIfNoneMatch(
  ifNoneMatchHeader: string | string[] | undefined,
  etag: string
): boolean {
  if (!ifNoneMatchHeader || !etag) return false
  const raw = Array.isArray(ifNoneMatchHeader)
    ? ifNoneMatchHeader.join(",")
    : ifNoneMatchHeader
  const candidates = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

  if (candidates.includes("*")) {
    return true
  }

  const normalize = (value: string) => value.replace(/^W\//i, "").trim()
  const normalizedTarget = normalize(etag)

  return candidates.some(
    (candidate) =>
      candidate === etag || normalize(candidate) === normalizedTarget
  )
}
