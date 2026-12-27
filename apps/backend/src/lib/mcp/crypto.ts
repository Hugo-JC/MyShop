import { MedusaError } from "@medusajs/framework/utils"
import crypto from "crypto"
import { getBackendEnv } from "../env"
import { MCP_PAT_PREFIX } from "./constants"

type JoseModule = typeof import("jose", { with: { "resolution-mode": "import" } })
type JwkType = import("jose", { with: { "resolution-mode": "import" } }).JWK
type CryptoKeyType = import("jose", { with: { "resolution-mode": "import" } }).CryptoKey

let josePromise: Promise<JoseModule> | null = null
function loadJose(): Promise<JoseModule> {
  if (!josePromise) {
    // Dynamic ESM import works cleanly under both Node 22 CJS and ESM runtimes.
    josePromise = Function('return import("jose")')() as Promise<JoseModule>
  }
  return josePromise
}

let cachedDevPepper: string | null = null

function getTokenPepper(): string {
  const env = getBackendEnv()
  if (env.MCP_TOKEN_PEPPER && env.MCP_TOKEN_PEPPER.length >= 16) {
    return env.MCP_TOKEN_PEPPER
  }
  if (env.NODE_ENV === "production") {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "MCP_TOKEN_PEPPER must be configured in production"
    )
  }
  if (!cachedDevPepper) {
    cachedDevPepper = crypto
      .createHash("sha256")
      .update(`dev-mcp-pepper:${env.JWT_SECRET}`)
      .digest("hex")
  }
  return cachedDevPepper
}

export function generateOpaqueToken(prefix: string, bytes = 32): string {
  return `${prefix}${crypto.randomBytes(bytes).toString("base64url")}`
}

export function generatePatToken(): {
  raw: string
  prefix: string
  hash: string
} {
  const raw = generateOpaqueToken(MCP_PAT_PREFIX, 32)
  return {
    raw,
    prefix: raw.slice(0, 18),
    hash: hashPatToken(raw),
  }
}

export function hashPatToken(rawToken: string): string {
  return crypto
    .createHmac("sha256", getTokenPepper())
    .update(rawToken)
    .digest("hex")
}

export function hashSha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex")
}

export function hashIpAddress(ip?: string | null): string | null {
  if (!ip || !ip.trim()) return null
  return crypto
    .createHmac("sha256", getTokenPepper())
    .update(ip.trim())
    .digest("hex")
    .slice(0, 24)
}

export function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  const bufA = Buffer.from(a, "utf8")
  const bufB = Buffer.from(b, "utf8")
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (!codeVerifier || codeVerifier.length < 43 || codeVerifier.length > 128) {
    return false
  }
  if (!/^[A-Za-z0-9\-._~]+$/.test(codeVerifier)) {
    return false
  }
  const computed = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url")
  return timingSafeHexEqual(computed, codeChallenge)
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize)
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const entry = (value as Record<string, unknown>)[key]
      if (entry !== undefined) {
        out[key] = canonicalize(entry)
      }
    }
    return out
  }
  return value
}

export function computePayloadHash(payload: unknown): string {
  return hashSha256(JSON.stringify(canonicalize(payload)))
}

const SENSITIVE_AUDIT_KEYS = new Set([
  "authorization",
  "token",
  "access_token",
  "refresh_token",
  "password",
  "secret",
  "client_secret",
  "code_verifier",
  "content_base64",
  "api_key",
  "apikey",
  "cookie",
])

export function sanitizeAuditArgs(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return "[truncated]"
  }
  if (value === null || value === undefined) {
    return value
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return value
  }
  if (typeof value === "string") {
    if (value.length > 240) {
      return `${value.slice(0, 120)}...[len=${value.length}]`
    }
    return value
  }
  if (Array.isArray(value)) {
    return value.slice(0, 15).map((item) => sanitizeAuditArgs(item, depth + 1))
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase()
      if (
        SENSITIVE_AUDIT_KEYS.has(lower) ||
        lower.includes("secret") ||
        lower.includes("token") ||
        lower.includes("password")
      ) {
        out[k] = "[redacted]"
      } else if (lower === "email" && typeof v === "string") {
        const [local, domain] = v.split("@")
        out[k] = domain ? `${(local || "").slice(0, 2)}***@${domain}` : "[redacted]"
      } else if (lower === "phone" && typeof v === "string") {
        out[k] = v.length > 4 ? `***${v.slice(-3)}` : "[redacted]"
      } else {
        out[k] = sanitizeAuditArgs(v, depth + 1)
      }
    }
    return out
  }
  return String(value)
}

type SigningKeyState = {
  privateKey: CryptoKeyType
  publicKey: CryptoKeyType
  publicJwk: JwkType
  alg: "ES256" | "RS256"
  kid: string
}

let cachedSigningKey: SigningKeyState | null = null

function normalizePemInput(rawPem: string): string {
  return rawPem
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim()
}

export async function loadSigningKeyFromPem(
  rawPem: string
): Promise<SigningKeyState> {
  const jose = await loadJose()
  const cleanedPem = normalizePemInput(rawPem)

  const nodePrivateKey = crypto.createPrivateKey(cleanedPem)
  const keyType = nodePrivateKey.asymmetricKeyType

  let resolvedAlg: "ES256" | "RS256"
  if (keyType === "ec") {
    const namedCurve = nodePrivateKey.asymmetricKeyDetails?.namedCurve
    if (namedCurve && namedCurve !== "prime256v1" && namedCurve !== "P-256") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Unsupported EC signing curve: ${namedCurve} (expected P-256)`
      )
    }
    resolvedAlg = "ES256"
  } else if (keyType === "rsa") {
    resolvedAlg = "RS256"
  } else {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unsupported MCP signing key type: ${String(keyType)}`
    )
  }

  // Convert SEC1/PKCS#1/PKCS#8 uniformly to PKCS#8 for WebCrypto import.
  const pkcs8Pem = nodePrivateKey
    .export({ type: "pkcs8", format: "pem" })
    .toString()

  // Keep the WebCrypto private key non-extractable and derive the public JWK
  // directly from Node's crypto module to avoid exportJWK(privateKey) failures.
  const privateKey = await jose.importPKCS8(pkcs8Pem, resolvedAlg, {
    extractable: false,
  })
  const publicJwk = crypto
    .createPublicKey(nodePrivateKey)
    .export({ format: "jwk" }) as JwkType

  const kidInput =
    resolvedAlg === "ES256"
      ? { kty: publicJwk.kty, crv: publicJwk.crv, x: publicJwk.x, y: publicJwk.y }
      : { kty: publicJwk.kty, n: publicJwk.n, e: publicJwk.e }
  const kid = hashSha256(JSON.stringify(kidInput)).slice(0, 16)

  publicJwk.kid = kid
  publicJwk.alg = resolvedAlg
  publicJwk.use = "sig"

  const publicKey = (await jose.importJWK(publicJwk, resolvedAlg)) as CryptoKeyType
  return { privateKey, publicKey, publicJwk, alg: resolvedAlg, kid }
}

async function loadSigningKey(): Promise<SigningKeyState> {
  if (cachedSigningKey) {
    return cachedSigningKey
  }

  const jose = await loadJose()
  const env = getBackendEnv()
  const pem = env.MCP_OAUTH_SIGNING_KEY_PEM?.trim()

  if (pem) {
    cachedSigningKey = await loadSigningKeyFromPem(pem)
    return cachedSigningKey
  }

  const generated = await jose.generateKeyPair("ES256", { extractable: true })
  const publicJwk = await jose.exportJWK(generated.publicKey)
  const kid = hashSha256(JSON.stringify(publicJwk)).slice(0, 16)
  publicJwk.kid = kid
  publicJwk.alg = "ES256"
  publicJwk.use = "sig"

  cachedSigningKey = {
    privateKey: generated.privateKey,
    publicKey: generated.publicKey,
    publicJwk,
    alg: "ES256",
    kid,
  }
  return cachedSigningKey
}

export async function getPublicJwks(): Promise<{ keys: JwkType[] }> {
  const state = await loadSigningKey()
  return { keys: [state.publicJwk] }
}

export type McpAccessTokenClaims = {
  sub: string
  client_id: string
  grant_id: string
  scope: string
  aud: string
  iss: string
  jti: string
  iat?: number
  exp?: number
}

export async function signMcpAccessToken(input: {
  userId: string
  clientId: string
  grantId: string
  scopes: string[]
  issuer: string
  audience: string
  ttlSeconds: number
}): Promise<string> {
  const jose = await loadJose()
  const state = await loadSigningKey()
  const jti = generateOpaqueToken("jti_", 16)

  return new jose.SignJWT({
    client_id: input.clientId,
    grant_id: input.grantId,
    scope: input.scopes.join(" "),
  })
    .setProtectedHeader({ alg: state.alg, kid: state.kid, typ: "JWT" })
    .setIssuer(input.issuer)
    .setAudience(input.audience)
    .setSubject(input.userId)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(`${input.ttlSeconds}s`)
    .sign(state.privateKey)
}

export async function verifyMcpAccessToken(
  token: string,
  expectedIssuer: string,
  expectedAudience: string
): Promise<McpAccessTokenClaims | null> {
  try {
    const jose = await loadJose()
    const state = await loadSigningKey()
    const { payload } = await jose.jwtVerify(token, state.publicKey, {
      issuer: expectedIssuer,
      audience: expectedAudience,
      algorithms: [state.alg],
    })
    if (
      typeof payload.sub !== "string" ||
      typeof payload.client_id !== "string" ||
      typeof payload.grant_id !== "string" ||
      typeof payload.scope !== "string" ||
      typeof payload.jti !== "string"
    ) {
      return null
    }
    return {
      sub: payload.sub,
      client_id: payload.client_id,
      grant_id: payload.grant_id,
      scope: payload.scope,
      aud: String(payload.aud),
      iss: String(payload.iss),
      jti: payload.jti,
      iat: payload.iat,
      exp: payload.exp,
    }
  } catch {
    return null
  }
}
