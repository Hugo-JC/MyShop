import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { withSingleflight } from "./circuit-breaker"
import { getCachedJson, setCachedJson } from "./cache"
import { isTrustedHost, normalizeSafeHost } from "./security"
import { validateStoreSlug } from "./tenant-slug"
import { isDedicatedSalesChannelForStore } from "./store-cleanup"
import { repairStoreSalesChannel } from "./store-channel-repair"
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
      status:
        | "invalid_slug"
        | "reserved_slug"
        | "not_found"
        | "suspended"
        | "channel_conflict"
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

type GraphQueryable = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data?: unknown[] }>
}

type ResolverScopeLike = {
  resolve?: <T = unknown>(key: string) => T
}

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
    default_country_code: (row.default_country_code || "ao").toLowerCase(),
  }
}

const CHANNEL_REPAIR_THROTTLE_SECONDS = 120

/**
 * Checks the store's channel; when the check fails, repairs the channel once
 * (throttled per store) and checks again. Old stores whose channel was shared,
 * unlinked or renamed used to answer 404 forever; now they heal themselves.
 */
async function verifySalesChannelIsolation(
  myshopService: MyshopModuleService,
  store: ResolvedMyshopStore,
  scope?: ResolverScopeLike
): Promise<{ ok: true } | { ok: false; message: string }> {
  const first = await verifySalesChannelIsolationOnce(myshopService, store, scope)
  if (first.ok || !scope?.resolve) return first

  const throttleKey = `mystore:channel-repair:${store.id}`
  if (await getCachedJson<number>(throttleKey)) return first
  await setCachedJson(throttleKey, Date.now(), CHANNEL_REPAIR_THROTTLE_SECONDS)

  try {
    const result = await repairStoreSalesChannel(scope as never, store.id)
    if (result.sales_channel_id) {
      store.sales_channel_id = result.sales_channel_id
    }
  } catch {
    return first
  }
  return verifySalesChannelIsolationOnce(myshopService, store, scope)
}

async function verifySalesChannelIsolationOnce(
  myshopService: MyshopModuleService,
  store: ResolvedMyshopStore,
  scope?: ResolverScopeLike
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!store.sales_channel_id) {
    return { ok: true }
  }

  const channelStores = await myshopService.listMyshopStores(
    { sales_channel_id: store.sales_channel_id },
    { select: ["id", "slug", "status"], take: 5 }
  )

  const conflicting = channelStores.filter((row) => row.id !== store.id)
  if (conflicting.length > 0) {
    return {
      ok: false,
      message: "Canal de vendas associado a mais de uma loja.",
    }
  }

  if (scope?.resolve) {
    const query = scope.resolve<GraphQueryable>(ContainerRegistrationKeys.QUERY)
    if (!query?.graph) {
      return {
        ok: false,
        message: "Nao foi possivel verificar o canal de vendas da loja.",
      }
    }

    try {
      const { data } = await query.graph({
        entity: "myshop_store",
        fields: ["id", "sales_channel.id"],
        filters: { id: store.id },
      })
      const linked = (data?.[0] as
        | {
            id?: string
            sales_channel?:
              | { id?: string | null }
              | { id?: string | null }[]
              | null
          }
        | undefined)?.sales_channel

      const linkedList = Array.isArray(linked)
        ? linked
        : linked
          ? [linked]
          : []
      if (
        linkedList.length === 0 ||
        !linkedList.some((sc) => sc?.id === store.sales_channel_id)
      ) {
        return {
          ok: false,
          message: "Canal de vendas nao associado a esta loja.",
        }
      }

      const { data: channels } = await query.graph({
        entity: "sales_channel",
        fields: ["id", "name", "description"],
        filters: { id: store.sales_channel_id },
      })
      const channel = channels?.[0] as
        | { id: string; name?: string | null; description?: string | null }
        | undefined
      if (
        isDedicatedSalesChannelForStore(channel, {
          name: store.name,
          slug: store.slug,
        })
      ) {
        return { ok: true }
      }

      if (store.medusa_store_id) {
        const { data: medusaStores } = await query.graph({
          entity: "store",
          fields: ["id", "default_sales_channel_id"],
          filters: { id: store.medusa_store_id },
        })
        const medusaStore = medusaStores?.[0] as
          | { default_sales_channel_id?: string | null }
          | undefined
        if (medusaStore?.default_sales_channel_id === store.sales_channel_id) {
          return { ok: true }
        }
      }

      return {
        ok: false,
        message: "Canal de vendas nao e exclusivo desta loja.",
      }
    } catch {
      return {
        ok: false,
        message: "Nao foi possivel verificar o canal de vendas da loja.",
      }
    }
  }

  return { ok: true }
}

export async function resolveTenantBySlug(
  myshopService: MyshopModuleService,
  rawSlug: string,
  options?: {
    allowSuspended?: boolean
    scope?: ResolverScopeLike
    forceVerify?: boolean
  }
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
    const loaded = await withSingleflight(
      `tenant:slug:${normalizedSlug}`,
      async () => {
        const rechecked = await getCachedJson<ResolvedMyshopStore>(cacheKey)
        if (rechecked) {
          return { ok: true as const, store: rechecked }
        }

        const bySlug = await myshopService.listMyshopStores(
          { slug: normalizedSlug },
          {
            select: [...STORE_SELECT_FIELDS],
            take: 1,
          }
        )

        if (!bySlug[0]) {
          return {
            ok: false as const,
            status: "not_found" as const,
            message: `Loja '${normalizedSlug}' nao encontrada.`,
          }
        }

        const candidate = toResolvedStore(bySlug[0])
        const isolationCheck = await verifySalesChannelIsolation(
          myshopService,
          candidate,
          options?.scope
        )
        if (!isolationCheck.ok) {
          return {
            ok: false as const,
            status: "channel_conflict" as const,
            message: isolationCheck.message,
            store: candidate,
          }
        }

        await setCachedJson(cacheKey, candidate, TENANT_RESOLVE_CACHE_TTL_SECONDS)
        return { ok: true as const, store: candidate }
      }
    )

    if (!loaded.ok) {
      return loaded
    }
    store = loaded.store
  } else if (options?.forceVerify && options?.scope) {
    // Only re-verify live DB links when explicitly requested by a mutation/admin guard;
    // regular read cache hits already hold a verified store/channel binding until TTL or invalidation.
    const isolationCheck = await verifySalesChannelIsolation(
      myshopService,
      store,
      options.scope
    )
    if (!isolationCheck.ok) {
      return {
        ok: false,
        status: "channel_conflict",
        message: isolationCheck.message,
        store,
      }
    }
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
  options?: { allowSuspended?: boolean; scope?: ResolverScopeLike }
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
    const loaded = await withSingleflight(
      `tenant:host:${normalizedHost}`,
      async () => {
        const rechecked = await getCachedJson<ResolvedMyshopStore>(cacheKey)
        if (rechecked) {
          return { ok: true as const, store: rechecked }
        }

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
            const candidate = toResolvedStore(found)
            const isolationCheck = await verifySalesChannelIsolation(
              myshopService,
              candidate,
              options?.scope
            )
            if (!isolationCheck.ok) {
              return {
                ok: false as const,
                status: "channel_conflict" as const,
                message: isolationCheck.message,
                store: candidate,
              }
            }
            await setCachedJson(cacheKey, candidate, TENANT_RESOLVE_CACHE_TTL_SECONDS)
            return { ok: true as const, store: candidate }
          }
        }
        return { ok: true as const, store: null }
      }
    )

    if (!loaded.ok) {
      return loaded
    }
    store = loaded.store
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
 * 2. Verified custom host/domain (for custom domain routing).
 */
export async function resolveTenantContext(
  myshopService: MyshopModuleService,
  input: {
    slug?: string | null
    headerSlug?: string | null
    host?: string | null
    allowSuspended?: boolean
    scope?: ResolverScopeLike
  }
): Promise<TenantResolutionResult> {
  const querySlug = input.slug?.trim() || ""
  const headerSlug = input.headerSlug?.trim() || ""

  if (querySlug && headerSlug) {
    if (querySlug.toLowerCase() !== headerSlug.toLowerCase()) {
      return {
        ok: false,
        status: "invalid_slug",
        message: "Tenant solicitado nao corresponde ao contexto do pedido.",
      }
    }
  }

  const effectiveSlug = headerSlug || querySlug
  if (effectiveSlug) {
    return resolveTenantBySlug(myshopService, effectiveSlug, {
      allowSuspended: input.allowSuspended,
      scope: input.scope,
    })
  }

  if (input.host && input.host.trim()) {
    return resolveTenantByHost(myshopService, input.host, {
      allowSuspended: input.allowSuspended,
      scope: input.scope,
    })
  }

  return {
    ok: false,
    status: "not_found",
    message: "Identificador da loja (slug ou dominio) obrigatorio.",
  }
}
