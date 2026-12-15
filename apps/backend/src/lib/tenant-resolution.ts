import { getCachedJson, setCachedJson } from "./cache"
import { isTrustedHost, normalizeSafeHost } from "./security"
import { validateStoreSlug } from "./tenant-slug"
import MyshopModuleService from "../modules/myshop/service"

export type TenantResolutionStrategy = "slug" | "domain"

export type ResolvedMyshopStore = {
  id: string
  name: string
  slug: string
  status: string
  primary_domain: string
  medusa_store_id: string | null
  sales_channel_id: string | null
  default_country_code: string
}

export type TenantResolutionResult =
  | {
      ok: true
      status: "active"
      strategy: TenantResolutionStrategy
      store: ResolvedMyshopStore
    }
  | {
      ok: false
      status: "invalid_slug" | "reserved_slug" | "not_found" | "suspended"
      message: string
      store?: ResolvedMyshopStore | null
    }

const TENANT_RESOLVE_CACHE_TTL_SECONDS = 60

const STORE_SELECT_FIELDS = [
  "id",
  "name",
  "slug",
  "status",
  "primary_domain",
  "medusa_store_id",
  "sales_channel_id",
  "default_country_code",
] as const

function toResolvedStore(row: {
  id: string
  name: string
  slug: string
  status: string
  primary_domain: string
  medusa_store_id?: string | null
  sales_channel_id?: string | null
  default_country_code?: string | null
}): ResolvedMyshopStore {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
    primary_domain: row.primary_domain,
    medusa_store_id: row.medusa_store_id ?? null,
    sales_channel_id: row.sales_channel_id ?? null,
    default_country_code: (row.default_country_code || "dk").toLowerCase(),
  }
}

export async function resolveTenantBySlug(
  myshopService: MyshopModuleService,
  rawSlug: string,
  options?: { allowSuspended?: boolean }
): Promise<TenantResolutionResult> {
  const validation = validateStoreSlug(rawSlug)
  if (!validation.valid) {
    return {
      ok: false,
      status:
        validation.code === "reserved" ? "reserved_slug" : "invalid_slug",
      message: validation.reason,
    }
  }

  const normalizedSlug = validation.normalized
  const cacheKey = `mystore:tenant-resolve:slug:${normalizedSlug}`
  let store = await getCachedJson<ResolvedMyshopStore>(cacheKey)

  if (!store) {
    const bySlug = await myshopService.listMyshopStores(
      { slug: normalizedSlug },
      {
        select: [...STORE_SELECT_FIELDS],
        take: 1,
      }
    )

    if (!bySlug[0]) {
      return {
        ok: false,
        status: "not_found",
        message: `Loja '${normalizedSlug}' nao encontrada.`,
      }
    }

    store = toResolvedStore(bySlug[0])
    await setCachedJson(cacheKey, store, TENANT_RESOLVE_CACHE_TTL_SECONDS)
  }

  if (store.status !== "active" && !options?.allowSuspended) {
    return {
      ok: false,
      status: "suspended",
      message: `Loja '${normalizedSlug}' encontra-se suspensa ou indisponivel.`,
      store,
    }
  }

  return {
    ok: true,
    status: "active",
    strategy: "slug",
    store,
  }
}

export async function resolveTenantByHost(
  myshopService: MyshopModuleService,
  rawHost: string,
  options?: { allowSuspended?: boolean }
): Promise<TenantResolutionResult> {
  const normalizedHost = normalizeSafeHost(rawHost)
  if (!normalizedHost) {
    return {
      ok: false,
      status: "not_found",
      message: "Dominio invalido para resolucao de loja.",
    }
  }

  const cacheKey = `mystore:tenant-resolve:host:${normalizedHost}`
  let store = await getCachedJson<ResolvedMyshopStore>(cacheKey)

  if (!store) {
    const domains = await myshopService.listStoreDomains(
      {
        hostname: normalizedHost,
        verification_status: "verified",
      },
      { select: ["id", "store_id", "hostname"], take: 1 }
    )

    if (
      domains.length > 0 &&
      isTrustedHost(
        normalizedHost,
        domains.map((d) => d.hostname)
      )
    ) {
      const found = await myshopService
        .retrieveMyshopStore(domains[0].store_id)
        .catch(() => null)

      if (found) {
        store = toResolvedStore(found)
        await setCachedJson(cacheKey, store, TENANT_RESOLVE_CACHE_TTL_SECONDS)
      }
    }
  }

  if (!store) {
    return {
      ok: false,
      status: "not_found",
      message: `Nenhuma loja associada ao dominio '${normalizedHost}'.`,
    }
  }

  if (store.status !== "active" && !options?.allowSuspended) {
    return {
      ok: false,
      status: "suspended",
      message: `Loja '${store.slug}' encontra-se suspensa ou indisponivel.`,
      store,
    }
  }

  return {
    ok: true,
    status: "active",
    strategy: "domain",
    store,
  }
}

/**
 * Centralized tenant resolution strategy:
 * 1. Explicit slug (path-based multi-tenancy) - strict, never falls back to another tenant.
 * 2. Verified custom host/domain (prepared for future custom-domain routing).
 */
export async function resolveTenantContext(
  myshopService: MyshopModuleService,
  input: {
    slug?: string | null
    host?: string | null
    allowSuspended?: boolean
  }
): Promise<TenantResolutionResult> {
  if (input.slug && input.slug.trim()) {
    return resolveTenantBySlug(myshopService, input.slug, {
      allowSuspended: input.allowSuspended,
    })
  }

  if (input.host && input.host.trim()) {
    return resolveTenantByHost(myshopService, input.host, {
      allowSuspended: input.allowSuspended,
    })
  }

  return {
    ok: false,
    status: "not_found",
    message: "Identificador da loja (slug ou dominio) obrigatorio.",
  }
}
