import dns from "node:dns/promises"
import net from "node:net"

export type CimdClientMetadata = {
  client_id: string
  client_name: string
  redirect_uris: string[]
  logo_uri?: string
  client_uri?: string
}

const MAX_CIMD_BYTES = 32 * 1024
const CIMD_TIMEOUT_MS = 3000

export function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip)
  if (version === 4) {
    const parts = ip.split(".").map((n) => parseInt(n, 10))
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true
    const [a, b] = parts
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    if (a >= 224) return true
    return false
  }
  if (version === 6) {
    const normalized = ip.toLowerCase()
    if (normalized === "::1" || normalized === "::") return true
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true
    if (normalized.startsWith("fe80")) return true
    if (normalized.startsWith("::ffff:")) {
      return isPrivateOrReservedIp(normalized.slice(7))
    }
    return false
  }
  return true
}

export function isValidRedirectUri(uri: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(uri)
  } catch {
    return false
  }
  if (parsed.hash) {
    return false
  }
  if (parsed.protocol === "https:") {
    const host = parsed.hostname.toLowerCase()
    if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
      return false
    }
    const bareHost = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host
    if (net.isIP(bareHost) !== 0 && isPrivateOrReservedIp(bareHost)) {
      return false
    }
    return true
  }
  if (parsed.protocol === "http:") {
    const host = parsed.hostname.toLowerCase()
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]"
  }
  return false
}

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"])

/**
 * Authorizes a requested OAuth redirect_uri against a client's registered list.
 * Follows RFC 8252 §7.3: exact match is always required except for loopback
 * `http://` URIs (127.0.0.1, localhost, [::1]), where only the port may vary
 * while scheme, host, path, and query must match identically.
 */
export function isRedirectUriAuthorized(
  requestedUri: string,
  registeredUris: string[]
): boolean {
  if (registeredUris.includes(requestedUri)) {
    return true
  }

  let requested: URL
  try {
    requested = new URL(requestedUri)
  } catch {
    return false
  }

  if (
    requested.protocol !== "http:" ||
    requested.hash ||
    requested.username ||
    requested.password
  ) {
    return false
  }

  const reqHost = requested.hostname.toLowerCase()
  if (!LOOPBACK_HOSTS.has(reqHost)) {
    return false
  }

  return registeredUris.some((raw) => {
    let registered: URL
    try {
      registered = new URL(raw)
    } catch {
      return false
    }
    if (
      registered.protocol !== "http:" ||
      registered.hash ||
      registered.username ||
      registered.password
    ) {
      return false
    }
    return (
      registered.hostname.toLowerCase() === reqHost &&
      registered.pathname === requested.pathname &&
      registered.search === requested.search
    )
  })
}

export function isCimdClientId(clientId: string): boolean {
  try {
    const parsed = new URL(clientId)
    return parsed.protocol === "https:" && parsed.pathname.length > 1 && !parsed.hash
  } catch {
    return false
  }
}

export async function fetchCimdClientMetadata(
  clientId: string
): Promise<CimdClientMetadata | null> {
  if (!isCimdClientId(clientId)) {
    return null
  }
  const parsed = new URL(clientId)
  const host = parsed.hostname.toLowerCase()
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return null
  }
  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    return null
  }

  try {
    const records = await dns.lookup(host, { all: true })
    if (records.length === 0) return null
    if (records.some((r) => isPrivateOrReservedIp(r.address))) {
      return null
    }
  } catch {
    return null
  }

  const response = await fetch(parsed.toString(), {
    method: "GET",
    headers: { Accept: "application/json" },
    redirect: "manual",
    signal: AbortSignal.timeout(CIMD_TIMEOUT_MS),
  })

  if (!response.ok || response.status >= 300) {
    return null
  }

  const reader = response.body?.getReader()
  if (!reader) {
    return null
  }
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) {
      total += value.byteLength
      if (total > MAX_CIMD_BYTES) {
        await reader.cancel().catch(() => undefined)
        return null
      }
      chunks.push(value)
    }
  }

  let json: Record<string, unknown>
  try {
    json = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>
  } catch {
    return null
  }

  if (json.client_id !== clientId) {
    return null
  }
  const redirectUris = Array.isArray(json.redirect_uris)
    ? json.redirect_uris.filter(
        (u): u is string => typeof u === "string" && isValidRedirectUri(u)
      )
    : []
  if (redirectUris.length === 0) {
    return null
  }

  const clientName =
    typeof json.client_name === "string" && json.client_name.trim()
      ? json.client_name.trim().slice(0, 80)
      : parsed.hostname

  const sanitizeOptionalPublicHttpsUrl = (raw: unknown): string | undefined => {
    if (typeof raw !== "string") return undefined
    const trimmed = raw.trim()
    if (!trimmed || trimmed.length > 300) return undefined
    try {
      const candidate = new URL(trimmed)
      if (candidate.protocol !== "https:" || candidate.username || candidate.password) {
        return undefined
      }
      const candidateHost = candidate.hostname.toLowerCase()
      if (
        !candidateHost ||
        candidateHost === "localhost" ||
        candidateHost.endsWith(".local") ||
        candidateHost.endsWith(".internal")
      ) {
        return undefined
      }
      const bare =
        candidateHost.startsWith("[") && candidateHost.endsWith("]")
          ? candidateHost.slice(1, -1)
          : candidateHost
      if (net.isIP(bare) !== 0 && isPrivateOrReservedIp(bare)) {
        return undefined
      }
      return candidate.toString()
    } catch {
      return undefined
    }
  }

  const logoUri = sanitizeOptionalPublicHttpsUrl(json.logo_uri)
  const clientUri = sanitizeOptionalPublicHttpsUrl(json.client_uri)

  return {
    client_id: clientId,
    client_name: clientName,
    redirect_uris: Array.from(new Set(redirectUris)).slice(0, 10),
    logo_uri: logoUri,
    client_uri: clientUri,
  }
}
