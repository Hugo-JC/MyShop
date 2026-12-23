import { describe, expect, it } from "bun:test"
import crypto from "crypto"
import { validateRasterImageUpload } from "../../media-validation"
import { SectionInstanceSchema } from "../../theme-guardrails"
import {
  isCimdClientId,
  isPrivateOrReservedIp,
  isRedirectUriAuthorized,
  isValidRedirectUri,
} from "../cimd"
import {
  computePayloadHash,
  generatePatToken,
  hashPatToken,
  loadSigningKeyFromPem,
  sanitizeAuditArgs,
  signMcpAccessToken,
  timingSafeHexEqual,
  verifyMcpAccessToken,
  verifyPkceS256,
} from "../crypto"
import { evaluateMcpPolicy } from "../policy-engine"
import {
  buildWwwAuthenticateHeader,
  type AuthenticatedMcpPrincipal,
} from "../auth"
import {
  parseScopeString,
  normalizeMcpIssuerUrl,
  normalizeMcpResourceUrl,
  selectMcpScopes,
} from "../constants"
import { signOAuthTxToken, verifyOAuthTxToken } from "../oauth-tx"
import {
  buildOAuthCompletionPayload,
  signWebhookPayload,
  validateWebhookUrlFormat,
} from "../oauth-webhook"
import type { AuthorizedStoreInfo } from "../store-context"

const basePrincipal: AuthenticatedMcpPrincipal = {
  grantId: "grant_1",
  grantType: "oauth",
  ownerUserId: "user_1",
  clientId: "https://client.example.com/oauth.json",
  label: "Test Agent",
  scopes: [
    "mcp:read",
    "stores:read",
    "catalog:read",
    "catalog:write",
    "inventory:write",
    "discounts:write",
    "themes:read",
    "themes:draft",
    "themes:publish",
    "finance:approve",
  ],
  allowedStoreMode: "all_authorized",
  allowedStoreIds: [],
  activeStoreId: "store_1",
}

const baseStore: AuthorizedStoreInfo = {
  id: "store_1",
  name: "Loja Teste",
  slug: "loja-teste",
  status: "active",
  primary_domain: "loja-teste.example.com",
  sales_channel_id: "sc_1",
  default_country_code: "ao",
  enabled: true,
  access_mode: "full",
  allowed_domains: [
    "stores",
    "catalog",
    "inventory",
    "orders",
    "customers",
    "discounts",
    "themes",
    "media",
    "notifications",
    "finance",
  ],
  max_bulk_items: 25,
  max_discount_percent_auto: 20,
  require_approval_for_publish: true,
  require_approval_for_delete: true,
  require_approval_for_finance: true,
}

describe("MCP crypto helpers", () => {
  it("generates and hashes PAT tokens consistently", () => {
    const pat = generatePatToken()
    expect(pat.raw.startsWith("msmcp_live_")).toBe(true)
    expect(pat.prefix).toBe(pat.raw.slice(0, 18))
    expect(timingSafeHexEqual(hashPatToken(pat.raw), pat.hash)).toBe(true)
    expect(timingSafeHexEqual(hashPatToken(`${pat.raw}x`), pat.hash)).toBe(false)
  })

  it("verifies PKCE S256 challenges and rejects invalid verifiers", () => {
    const verifier = "a".repeat(48)
    const challenge = crypto.createHash("sha256").update(verifier).digest("base64url")
    expect(verifyPkceS256(verifier, challenge)).toBe(true)
    expect(verifyPkceS256("b".repeat(48), challenge)).toBe(false)
    expect(verifyPkceS256("short", challenge)).toBe(false)
  })

  it("computes canonical payload hash independent of object key order", () => {
    const h1 = computePayloadHash({ a: 1, b: { y: 2, x: 3 }, c: undefined })
    const h2 = computePayloadHash({ b: { x: 3, y: 2 }, a: 1 })
    const h3 = computePayloadHash({ b: { x: 4, y: 2 }, a: 1 })
    expect(h1).toBe(h2)
    expect(h1).not.toBe(h3)
  })

  it("sanitizes secrets, tokens, emails, and phones in audit logs", () => {
    const clean = sanitizeAuditArgs({
      product_id: "prod_1",
      access_token: "secret-jwt",
      content_base64: "data:image/png;base64,AAA",
      email: "lojista@angola.ao",
      phone: "+244923456789",
    }) as Record<string, unknown>

    expect(clean.product_id).toBe("prod_1")
    expect(clean.access_token).toBe("[redacted]")
    expect(clean.content_base64).toBe("[redacted]")
    expect(clean.email).toBe("lo***@angola.ao")
    expect(clean.phone).toBe("***789")
  })

  it("signs and verifies ES256 access tokens with strict issuer and audience", async () => {
    const issuer = "https://api.myshop.ao"
    const audience = "https://api.myshop.ao/mcp"
    const jwt = await signMcpAccessToken({
      userId: "user_123",
      clientId: "chatgpt-client",
      grantId: "grant_abc",
      scopes: ["mcp:read", "catalog:read"],
      issuer,
      audience,
      ttlSeconds: 300,
    })

    const verified = await verifyMcpAccessToken(jwt, issuer, audience)
    expect(verified).not.toBeNull()
    expect(verified?.sub).toBe("user_123")
    expect(verified?.grant_id).toBe("grant_abc")

    const wrongAud = await verifyMcpAccessToken(jwt, issuer, "https://other.ao/mcp")
    expect(wrongAud).toBeNull()

    const wrongIss = await verifyMcpAccessToken(jwt, "https://evil.ao", audience)
    expect(wrongIss).toBeNull()
  })
})

describe("MCP 3-layer policy engine", () => {
  it("permanently blocks forbidden tools", () => {
    const res = evaluateMcpPolicy({
      toolName: "delete_store",
      principal: basePrincipal,
      store: baseStore,
      domain: "stores",
      requiredScope: "stores:read",
      isWrite: true,
    })
    expect(res.decision).toBe("block")
  })

  it("blocks when scope or domain is missing or store is read-only", () => {
    const missingScope = evaluateMcpPolicy({
      toolName: "create_product",
      principal: { ...basePrincipal, scopes: ["catalog:read"] },
      store: baseStore,
      domain: "catalog",
      requiredScope: "catalog:write",
      isWrite: true,
    })
    expect(missingScope.decision).toBe("block")

    const domainDisabled = evaluateMcpPolicy({
      toolName: "list_orders",
      principal: basePrincipal,
      store: { ...baseStore, allowed_domains: ["catalog"] },
      domain: "orders",
      requiredScope: "mcp:read",
      isWrite: false,
    })
    expect(domainDisabled.decision).toBe("block")

    const readOnly = evaluateMcpPolicy({
      toolName: "create_product",
      principal: basePrincipal,
      store: { ...baseStore, access_mode: "read_only" },
      domain: "catalog",
      requiredScope: "catalog:write",
      isWrite: true,
    })
    expect(readOnly.decision).toBe("block")
  })

  it("requires human approval for deletions, theme publish, finance, bulk, discount cap, and >50% price drop", () => {
    expect(
      evaluateMcpPolicy({
        toolName: "delete_product",
        principal: basePrincipal,
        store: baseStore,
        domain: "catalog",
        requiredScope: "catalog:write",
        isWrite: true,
        riskHint: "delete",
      }).decision
    ).toBe("require_approval")

    expect(
      evaluateMcpPolicy({
        toolName: "publish_theme",
        principal: basePrincipal,
        store: baseStore,
        domain: "themes",
        requiredScope: "themes:publish",
        isWrite: true,
        riskHint: "theme_publish",
      }).decision
    ).toBe("require_approval")

    expect(
      evaluateMcpPolicy({
        toolName: "update_variant_prices",
        principal: basePrincipal,
        store: baseStore,
        domain: "inventory",
        requiredScope: "inventory:write",
        isWrite: true,
        bulkCount: 30,
      }).decision
    ).toBe("require_approval")

    expect(
      evaluateMcpPolicy({
        toolName: "create_promotion",
        principal: basePrincipal,
        store: baseStore,
        domain: "discounts",
        requiredScope: "discounts:write",
        isWrite: true,
        discountPercent: 35,
      }).decision
    ).toBe("require_approval")

    expect(
      evaluateMcpPolicy({
        toolName: "update_variant_prices",
        principal: basePrincipal,
        store: baseStore,
        domain: "inventory",
        requiredScope: "inventory:write",
        isWrite: true,
        priceDropPercent: 60,
      }).decision
    ).toBe("require_approval")

    expect(
      evaluateMcpPolicy({
        toolName: "create_promotion",
        principal: basePrincipal,
        store: baseStore,
        domain: "discounts",
        requiredScope: "discounts:write",
        isWrite: true,
        discountPercent: 10,
      }).decision
    ).toBe("allow")
  })
})

describe("CIMD & redirect URI validation", () => {
  it("blocks private/reserved IPs and allows public IPs", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true)
    expect(isPrivateOrReservedIp("10.0.0.1")).toBe(true)
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true)
    expect(isPrivateOrReservedIp("192.168.1.5")).toBe(true)
    expect(isPrivateOrReservedIp("::1")).toBe(true)
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true)
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false)
  })

  it("validates redirect URIs and CIMD URLs strictly", () => {
    expect(isValidRedirectUri("https://chatgpt.com/connector_platform_oauth_redirect")).toBe(true)
    expect(isValidRedirectUri("http://127.0.0.1:6274/callback")).toBe(true)
    expect(isValidRedirectUri("http://evil.example.com/callback")).toBe(false)
    expect(isValidRedirectUri("https://169.254.169.254/latest")).toBe(false)
    expect(isValidRedirectUri("javascript:alert(1)")).toBe(false)
    expect(isValidRedirectUri("https://example.com/cb#frag")).toBe(false)

    expect(isCimdClientId("https://claude.ai/oauth/client.json")).toBe(true)
    expect(isCimdClientId("http://claude.ai/oauth/client.json")).toBe(false)
    expect(isCimdClientId("not-a-url")).toBe(false)
  })

  it("allows ephemeral ports on loopback HTTP redirect URIs per RFC 8252 §7.3", () => {
    const registered = [
      "http://127.0.0.1/",
      "http://127.0.0.1:33418/callback",
      "http://localhost/oauth/cb",
      "http://[::1]/cb",
      "https://vscode.dev/redirect",
    ]

    // Loopback port variations allowed
    expect(isRedirectUriAuthorized("http://127.0.0.1:54335/", registered)).toBe(true)
    expect(isRedirectUriAuthorized("http://127.0.0.1:54335", registered)).toBe(true)
    expect(isRedirectUriAuthorized("http://127.0.0.1:59123/callback", registered)).toBe(true)
    expect(isRedirectUriAuthorized("http://localhost:41000/oauth/cb", registered)).toBe(true)
    expect(isRedirectUriAuthorized("http://[::1]:42000/cb", registered)).toBe(true)
    expect(isRedirectUriAuthorized("https://vscode.dev/redirect", registered)).toBe(true)

    // Strict rejections
    expect(isRedirectUriAuthorized("http://127.0.0.1:54335/evil", registered)).toBe(false)
    expect(isRedirectUriAuthorized("http://127.0.0.1:54335/callback?extra=1", registered)).toBe(false)
    expect(isRedirectUriAuthorized("http://localhost:54335/", registered)).toBe(false)
    expect(isRedirectUriAuthorized("https://vscode.dev:8443/redirect", registered)).toBe(false)
    expect(isRedirectUriAuthorized("https://127.0.0.1:54335/", registered)).toBe(false)
    expect(isRedirectUriAuthorized("http://user:pass@127.0.0.1:54335/", registered)).toBe(false)
    expect(isRedirectUriAuthorized("http://evil.example.com:54335/", registered)).toBe(false)
    expect(isRedirectUriAuthorized("http://127.0.0.1:54335/#frag", registered)).toBe(false)
  })
})

describe("Media & theme guardrails", () => {
  it("blocks SVG and verifies PNG magic bytes", () => {
    const svg = validateRasterImageUpload({
      mimeType: "image/svg+xml",
      contentBase64: Buffer.from("<svg><script>alert(1)</script></svg>").toString("base64"),
    })
    expect(svg.ok).toBe(false)

    const fakePng = validateRasterImageUpload({
      mimeType: "image/png",
      contentBase64: Buffer.from("not-really-a-png-file-at-all").toString("base64"),
    })
    expect(fakePng.ok).toBe(false)

    const realPngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ])
    const validPng = validateRasterImageUpload({
      mimeType: "image/png",
      contentBase64: realPngHeader.toString("base64"),
    })
    expect(validPng.ok).toBe(true)
  })

  it("blocks unsafe markup or javascript URLs inside theme section settings", () => {
    const safe = SectionInstanceSchema.safeParse({
      id: "hero_1",
      type: "hero_banner",
      enabled: true,
      settings: { title: "Nova Colecao Luanda", cta_url: "/colecoes/verao" },
    })
    expect(safe.success).toBe(true)

    const unsafe = SectionInstanceSchema.safeParse({
      id: "hero_1",
      type: "hero_banner",
      enabled: true,
      settings: { nested: { link: "javascript:alert(1)" } },
    })
    expect(unsafe.success).toBe(false)
  })
})

describe("MCP HTTP discovery & RFC 6750 compliance", () => {
  it("uses the standard catalog permissions when an OAuth client omits scope", () => {
    expect(parseScopeString()).toEqual([
      "mcp:read",
      "stores:read",
      "catalog:read",
      "catalog:write",
    ])
  })

  it("omits error attribute on missing_token challenges and includes it on invalid_token", () => {
    const missing = buildWwwAuthenticateHeader("missing_token", "Token Bearer obrigatorio.")
    expect(missing).toContain('resource_metadata="')
    expect(missing).toContain(
      'scope="mcp:read stores:read stores:write catalog:read catalog:write'
    )
    expect(missing).not.toContain("error=")

    const invalid = buildWwwAuthenticateHeader("invalid_token", "Chave MCP invalida.")
    expect(invalid).toContain('error="invalid_token"')
    expect(invalid).toContain('error_description="Chave MCP invalida."')
  })

  it("only grants requested scopes selected by the merchant", () => {
    const requested = ["mcp:read", "stores:read", "catalog:read", "catalog:write"] as const
    expect(
      selectMcpScopes([...requested], ["mcp:read", "catalog:write"])
    ).toEqual(["mcp:read", "catalog:write"])
    expect(selectMcpScopes([...requested], ["orders:read"])).toBeNull()
    expect(selectMcpScopes([...requested], [])).toBeNull()
    expect(selectMcpScopes([...requested])).toEqual([...requested])
  })

  it("appends /mcp when MCP_PUBLIC_URL mistakenly points to the backend root and strips /mcp from MCP_OAUTH_ISSUER", () => {
    expect(
      normalizeMcpResourceUrl("http://localhost:9000", "http://localhost:9000")
    ).toBe("http://localhost:9000/mcp")
    expect(
      normalizeMcpResourceUrl("http://localhost:9000/", "http://localhost:9000")
    ).toBe("http://localhost:9000/mcp")
    expect(
      normalizeMcpResourceUrl("http://localhost:9000/mcp/", "http://localhost:9000")
    ).toBe("http://localhost:9000/mcp")
    expect(
      normalizeMcpResourceUrl("https://mcp.myshop.ao", "https://api.myshop.ao")
    ).toBe("https://mcp.myshop.ao")

    expect(normalizeMcpIssuerUrl("http://localhost:9000/mcp")).toBe("http://localhost:9000")
    expect(normalizeMcpIssuerUrl("http://localhost:9000/mcp/")).toBe("http://localhost:9000")
    expect(normalizeMcpIssuerUrl("https://api.myshop.ao/mcp")).toBe("https://api.myshop.ao")
    expect(normalizeMcpIssuerUrl("http://localhost:9000/")).toBe("http://localhost:9000")
    expect(normalizeMcpIssuerUrl(undefined)).toBe("http://localhost:9000")
  })

  it("signs, verifies, and rejects tampered or expired OAuth transaction tokens", () => {
    const secret = "unit-test-cookie-secret-123456"
    const now = 1_700_000_000
    const token = signOAuthTxToken(
      {
        client_id: "https://vscode.dev/oauth/client.json",
        redirect_uri: "http://127.0.0.1:54321/",
        code_challenge: "c".repeat(48),
        code_challenge_method: "S256",
        state: "state_xyz",
        scope: "mcp:read stores:read",
        resource: "http://localhost:9000/mcp",
      },
      { secret, nowSeconds: now, ttlSeconds: 600 }
    )

    const valid = verifyOAuthTxToken(token, { secret, nowSeconds: now + 30 })
    expect(valid).not.toBeNull()
    expect(valid?.client_id).toBe("https://vscode.dev/oauth/client.json")
    expect(valid?.redirect_uri).toBe("http://127.0.0.1:54321/")
    expect(valid?.state).toBe("state_xyz")

    // Expired
    expect(verifyOAuthTxToken(token, { secret, nowSeconds: now + 601 })).toBeNull()
    // Wrong secret
    expect(verifyOAuthTxToken(token, { secret: "different-secret-987654", nowSeconds: now })).toBeNull()
    // Tampered payload
    const [, sig] = token.split(".")
    const forgedPayload = Buffer.from(
      JSON.stringify({
        client_id: "https://evil.example/client.json",
        redirect_uri: "https://evil.example/cb",
        code_challenge: "c".repeat(48),
        code_challenge_method: "S256",
        exp: now + 600,
      })
    ).toString("base64url")
    expect(verifyOAuthTxToken(`${forgedPayload}.${sig}`, { secret, nowSeconds: now })).toBeNull()
    // Malformed
    expect(verifyOAuthTxToken("not-a-token", { secret, nowSeconds: now })).toBeNull()
    expect(verifyOAuthTxToken(undefined, { secret, nowSeconds: now })).toBeNull()
  })

  it("loads EC PKCS#8, EC SEC1, and RSA PKCS#8 PEM keys without exporting private CryptoKey", async () => {
    const jose = (await Function('return import("jose")')()) as typeof import("jose", {
      with: { "resolution-mode": "import" }
    })

    // 1. EC P-256 PKCS#8 (with Windows escaped \n and surrounding quotes)
    const ecPair = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" })
    const ecPkcs8Pem = ecPair.privateKey.export({ type: "pkcs8", format: "pem" }).toString()
    const escapedEcPem = `"${ecPkcs8Pem.replace(/\n/g, "\\n")}"`

    const ecState = await loadSigningKeyFromPem(escapedEcPem)
    expect(ecState.alg).toBe("ES256")
    expect(ecState.privateKey.extractable).toBe(false)
    expect(ecState.publicJwk.d).toBeUndefined()
    expect(ecState.publicJwk.kid).toBe(ecState.kid)
    expect(ecState.publicJwk.use).toBe("sig")

    const ecJwt = await new jose.SignJWT({ sub: "user_1" })
      .setProtectedHeader({ alg: ecState.alg, kid: ecState.kid })
      .setIssuedAt()
      .setExpirationTime("60s")
      .sign(ecState.privateKey)
    const ecVerified = await jose.jwtVerify(ecJwt, ecState.publicKey, { algorithms: ["ES256"] })
    expect(ecVerified.payload.sub).toBe("user_1")

    // 2. EC P-256 SEC1 (BEGIN EC PRIVATE KEY)
    const ecSec1Pem = ecPair.privateKey.export({ type: "sec1", format: "pem" }).toString()
    const ecSec1State = await loadSigningKeyFromPem(ecSec1Pem)
    expect(ecSec1State.alg).toBe("ES256")
    expect(ecSec1State.kid).toBe(ecState.kid)

    // 3. RSA 2048 PKCS#8
    const rsaPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 })
    const rsaPkcs8Pem = rsaPair.privateKey.export({ type: "pkcs8", format: "pem" }).toString()
    const rsaState = await loadSigningKeyFromPem(rsaPkcs8Pem)
    expect(rsaState.alg).toBe("RS256")
    expect(rsaState.privateKey.extractable).toBe(false)
    expect(rsaState.publicJwk.d).toBeUndefined()
    expect(rsaState.publicJwk.p).toBeUndefined()

    const rsaJwt = await new jose.SignJWT({ sub: "user_2" })
      .setProtectedHeader({ alg: rsaState.alg, kid: rsaState.kid })
      .setIssuedAt()
      .setExpirationTime("60s")
      .sign(rsaState.privateKey)
    const rsaVerified = await jose.jwtVerify(rsaJwt, rsaState.publicKey, { algorithms: ["RS256"] })
    expect(rsaVerified.payload.sub).toBe("user_2")
  })

  it("validates OAuth completion webhook URLs, signs payloads with HMAC-SHA256, and omits secrets", () => {
    expect(validateWebhookUrlFormat("https://hooks.myshop.ao/oauth")?.toString()).toBe(
      "https://hooks.myshop.ao/oauth"
    )
    expect(validateWebhookUrlFormat("http://hooks.myshop.ao/oauth")).toBeNull()
    expect(validateWebhookUrlFormat("https://localhost/hook")).toBeNull()
    expect(validateWebhookUrlFormat("https://127.0.0.1/hook")).toBeNull()
    expect(validateWebhookUrlFormat("https://169.254.169.254/latest")).toBeNull()
    expect(validateWebhookUrlFormat("https://10.0.0.5/hook")).toBeNull()
    expect(validateWebhookUrlFormat("https://user:pass@hooks.myshop.ao/oauth")).toBeNull()

    const payload = buildOAuthCompletionPayload({
      event: "mcp.oauth.token_issued",
      clientId: "https://vscode.dev/oauth/client.json",
      clientName: "GitHub Copilot",
      grantId: "grant_123",
      userId: "user_1",
      scopes: ["mcp:read", "stores:read"],
      allowedStoreCount: 2,
      issuer: "http://localhost:9000",
      resource: "http://localhost:9000/mcp",
    })
    const raw = JSON.stringify(payload)
    expect(raw).not.toContain("access_token")
    expect(raw).not.toContain("refresh_token")
    expect(raw).not.toContain("code_verifier")
    expect(payload.event).toBe("mcp.oauth.token_issued")
    expect(payload.allowed_store_count).toBe(2)

    const sig1 = signWebhookPayload(raw, "1700000000", "whsec_test_123")
    const sig2 = signWebhookPayload(raw, "1700000000", "whsec_test_123")
    const sigOther = signWebhookPayload(raw, "1700000001", "whsec_test_123")
    expect(timingSafeHexEqual(sig1, sig2)).toBe(true)
    expect(timingSafeHexEqual(sig1, sigOther)).toBe(false)
  })
})
