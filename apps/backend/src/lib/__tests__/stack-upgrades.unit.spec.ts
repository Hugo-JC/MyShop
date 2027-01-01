import { describe, expect, it } from "bun:test"
import {
  buildTenantKvRecord,
  normalizeCustomHostname,
} from "../cloudflare-saas"
import { getIntegrationsSummary } from "../integrations-status"
import {
  buildTenantSearchFilter,
  escapeMeilisearchFilterValue,
  normalizeMeilisearchHost,
} from "../meilisearch-client"
import {
  parseSentryDsn,
  redactSensitiveString,
  scrubSensitiveEventData,
} from "../observability"
import { resolveQueueDriver } from "../queue"
import {
  isTriggerTaskId,
  normalizeTriggerApiUrl,
  resolveTriggerTaskConfig,
} from "../trigger-jobs"

describe("observability helpers", () => {
  it("parses valid Sentry DSNs and builds the envelope endpoint", () => {
    const parsed = parseSentryDsn("https://abc123def456@o42.ingest.sentry.io/987654")
    expect(parsed).not.toBeNull()
    expect(parsed?.publicKey).toBe("abc123def456")
    expect(parsed?.projectId).toBe("987654")
    expect(parsed?.envelopeUrl).toBe("https://o42.ingest.sentry.io/api/987654/envelope/")
  })

  it("rejects invalid, credential-bearing, or private/loopback Sentry DSNs", () => {
    expect(parseSentryDsn("")).toBeNull()
    expect(parseSentryDsn("ftp://key@o42.ingest.sentry.io/1")).toBeNull()
    expect(parseSentryDsn("https://key:secret@o42.ingest.sentry.io/1")).toBeNull()
    expect(parseSentryDsn("http://key@127.0.0.1:9000/1")).toBeNull()
    expect(parseSentryDsn("http://key@10.0.0.5/1")).toBeNull()
    expect(parseSentryDsn("http://key@169.254.169.254/1")).toBeNull()
    expect(parseSentryDsn("https://key@o42.ingest.sentry.io/")).toBeNull()
  })

  it("redacts headers, tokens, secrets, and query parameters recursively", () => {
    const scrubbed = scrubSensitiveEventData({
      authorization: "Bearer super-secret-jwt",
      cookie: "connect.sid=abc",
      nested: {
        api_key: "pk_live_123",
        password: "pw",
        "x-mystore-ssr-auth": "ssr-secret",
        note: "Calling https://example.com/hook?token=xyz123&ok=1 with Bearer mytoken",
      },
      safe: "visible-value",
    })

    expect(scrubbed.authorization).toBe("[REDACTED]")
    expect(scrubbed.cookie).toBe("[REDACTED]")
    expect(scrubbed.nested.api_key).toBe("[REDACTED]")
    expect(scrubbed.nested.password).toBe("[REDACTED]")
    expect(scrubbed.nested["x-mystore-ssr-auth"]).toBe("[REDACTED]")
    expect(scrubbed.nested.note).not.toContain("xyz123")
    expect(scrubbed.nested.note).not.toContain("mytoken")
    expect(scrubbed.nested.note).toContain("ok=1")
    expect(scrubbed.safe).toBe("visible-value")
    expect(redactSensitiveString("sk_test_abcdef123456")).toBe("[REDACTED]")
  })
})

describe("meilisearch tenant-safe helpers", () => {
  it("escapes quotes, backslashes, and newlines in filter values", () => {
    expect(escapeMeilisearchFilterValue('sc_1" OR 1=1\n\\')).toBe(
      'sc_1\\" OR 1=1\\\\'
    )
  })

  it("always enforces sales_channel_ids and blocks overriding it via extra filters", () => {
    const filter = buildTenantSearchFilter({
      salesChannelId: 'sc_loja_a" OR status = "draft',
      status: "published",
      categoryIds: ["cat_1", "cat_2"],
      extraSafeEqFilters: [
        { field: "sales_channel_ids", value: "sc_other" },
        { field: "labels.value", value: "destaque" },
        { field: "bad field!", value: "x" },
      ],
    })

    expect(filter).toContain(
      'sales_channel_ids = "sc_loja_a\\" OR status = \\"draft"'
    )
    expect(filter).not.toContain("sc_other")
    expect(filter).toContain('status = "published"')
    expect(filter).toContain('(category.id = "cat_1" OR category.id = "cat_2")')
    expect(filter).toContain('labels.value = "destaque"')
    expect(filter).not.toContain("bad field!")
  })

  it("rejects empty salesChannelId and unsafe Meilisearch hosts", () => {
    expect(() => buildTenantSearchFilter({ salesChannelId: "   " })).toThrow()
    expect(normalizeMeilisearchHost("https://search.myshop.ao/")).toBe(
      "https://search.myshop.ao"
    )
    expect(normalizeMeilisearchHost("http://169.254.169.254")).toBeNull()
    expect(normalizeMeilisearchHost("https://user:pass@search.myshop.ao")).toBeNull()
    expect(normalizeMeilisearchHost("file:///etc/passwd")).toBeNull()
  })
})

describe("cloudflare saas and kv helpers", () => {
  it("accepts valid custom hostnames and normalizes casing/trailing dots", () => {
    expect(normalizeCustomHostname("  Loja.Exemplo.AO. ")).toBe("loja.exemplo.ao")
    expect(normalizeCustomHostname("shop.brand.co.uk")).toBe("shop.brand.co.uk")
  })

  it("rejects schemes, ports, paths, wildcards, IPs, and loopback hosts", () => {
    expect(normalizeCustomHostname("https://loja.exemplo.ao")).toBeNull()
    expect(normalizeCustomHostname("loja.exemplo.ao:443")).toBeNull()
    expect(normalizeCustomHostname("loja.exemplo.ao/admin")).toBeNull()
    expect(normalizeCustomHostname("*.exemplo.ao")).toBeNull()
    expect(normalizeCustomHostname("127.0.0.1")).toBeNull()
    expect(normalizeCustomHostname("192.168.1.1")).toBeNull()
    expect(normalizeCustomHostname("localhost")).toBeNull()
    expect(normalizeCustomHostname("app.local")).toBeNull()
  })

  it("builds normalized tenant KV records", () => {
    const record = buildTenantKvRecord({
      storeId: "store_123",
      slug: "MinhaLoja",
      salesChannelId: "sc_123",
      defaultCountryCode: "AO",
    })
    expect(record.storeId).toBe("store_123")
    expect(record.slug).toBe("minhaloja")
    expect(record.salesChannelId).toBe("sc_123")
    expect(record.defaultCountryCode).toBe("ao")
    expect(record.status).toBe("active")
    expect(record.updatedAt.length).toBeGreaterThan(10)
  })
})

describe("trigger.dev dispatcher helpers", () => {
  it("enforces strict task allowlist and API URL validation", () => {
    expect(isTriggerTaskId("catalog-search-reconcile")).toBe(true)
    expect(isTriggerTaskId("order-auto-complete-notify")).toBe(true)
    expect(isTriggerTaskId("arbitrary-shell-task")).toBe(false)
    expect(resolveTriggerTaskConfig("domain-kv-sync")?.fallbackQueue).toBe(
      "theme-snapshots"
    )
    expect(resolveTriggerTaskConfig("../escape")).toBeNull()
    expect(normalizeTriggerApiUrl(undefined)).toBe("https://api.trigger.dev")
    expect(normalizeTriggerApiUrl("https://trigger.myshop.ao/")).toBe(
      "https://trigger.myshop.ao"
    )
    expect(normalizeTriggerApiUrl("http://169.254.169.254")).toBeNull()
    expect(normalizeTriggerApiUrl("ftp://trigger.myshop.ao")).toBeNull()
  })
})

describe("integrations status and queue safety", () => {
  it("reports redis_infra as fallback when REDIS_SUPPORTS_LUA is not true", () => {
    const summary = getIntegrationsSummary({
      REDIS_URL: "redis://localhost:6379",
      REDIS_SUPPORTS_LUA: "false",
      TRIGGER_SECRET_KEY: "tr_secret_test_value",
      CLOUDFLARE_ZONE_ID: "zone_1",
      CLOUDFLARE_API_TOKEN: "cf_secret_token_value",
      CLOUDFLARE_SAAS_FALLBACK_ORIGIN: "fallback.myshop.ao",
      SENTRY_DSN: "https://publickey@o1.ingest.sentry.io/123",
    })

    const redisItem = summary.items.find((i) => i.id === "redis_infra")
    const triggerItem = summary.items.find((i) => i.id === "trigger_dev")
    const cfItem = summary.items.find((i) => i.id === "cloudflare_saas")
    const sentryItem = summary.items.find((i) => i.id === "sentry")

    expect(redisItem?.configured).toBe(false)
    expect(redisItem?.mode).toBe("fallback")
    expect(triggerItem?.configured).toBe(true)
    expect(triggerItem?.mode).toBe("live")
    expect(cfItem?.configured).toBe(true)
    expect(cfItem?.mode).toBe("live")
    expect(sentryItem?.configured).toBe(true)
    expect(sentryItem?.mode).toBe("live")

    const serialized = JSON.stringify(summary)
    expect(serialized).not.toContain("tr_secret_test_value")
    expect(serialized).not.toContain("cf_secret_token_value")
    expect(serialized).not.toContain("publickey@o1.ingest.sentry.io")
  })

  it("reports redis_infra as live when REDIS_URL and REDIS_SUPPORTS_LUA=true", () => {
    const summary = getIntegrationsSummary({
      REDIS_URL: "redis://localhost:6379",
      REDIS_SUPPORTS_LUA: "true",
    })
    const redisItem = summary.items.find((i) => i.id === "redis_infra")
    expect(redisItem?.configured).toBe(true)
    expect(redisItem?.mode).toBe("live")
  })

  it("keeps queue driver in-process unless REDIS_SUPPORTS_LUA is true and Redis URL is set", () => {
    expect(
      resolveQueueDriver(
        { REDIS_URL: "redis://127.0.0.1:6379", REDIS_SUPPORTS_LUA: "false" },
        1000,
        0
      )
    ).toBe("in-process")
    expect(
      resolveQueueDriver(
        { REDIS_URL: "redis://127.0.0.1:6379", REDIS_SUPPORTS_LUA: "true" },
        1000,
        0
      )
    ).toBe("bullmq-redis")
    expect(
      resolveQueueDriver(
        { REDIS_URL: "redis://127.0.0.1:6379", REDIS_SUPPORTS_LUA: "true" },
        1000,
        2000
      )
    ).toBe("in-process")
    expect(
      resolveQueueDriver({ REDIS_SUPPORTS_LUA: "true" }, 1000, 0)
    ).toBe("in-process")
  })
})
