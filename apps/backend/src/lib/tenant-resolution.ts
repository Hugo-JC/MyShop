import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"
import { isValidTenantSlug } from "./tenant-slugs"

export type ResolvedTenantContext = {
  id: string
  name: string
  slug: string
  status: string
  sales_channel_id: string | null
  primary_domain: string
}

type TenantGraphQuery = {
  graph(input: {
    entity: string
    fields: string[]
    filters: Record<string, string>
  }): Promise<{ data: unknown[] }>
}

export async function validateTenantSalesChannelOwnership(
  scope: {
    resolve: <T>(name: string) => T
  },
  service: MyshopModuleService,
  store: ResolvedTenantContext
): Promise<void> {
  const salesChannelId = store.sales_channel_id
  if (!salesChannelId) {
    return
  }

  const query = scope.resolve<TenantGraphQuery>(
    ContainerRegistrationKeys.QUERY
  )
  const { data } = await query.graph({
    entity: "myshop_store",
    fields: ["id", "sales_channel.id"],
    filters: { id: store.id },
  })
  const linkedStore = (data ?? [])[0] as
    | {
        sales_channel?: { id?: string } | { id?: string }[] | null
      }
    | undefined
  const relatedChannels = Array.isArray(linkedStore?.sales_channel)
    ? linkedStore.sales_channel
    : linkedStore?.sales_channel
      ? [linkedStore.sales_channel]
      : []

  if (!relatedChannels.some((channel) => channel.id === salesChannelId)) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Canal de vendas nao associado a esta loja"
    )
  }

  const assignments = await service.listMyshopStores(
    { sales_channel_id: salesChannelId },
    { select: ["id"], take: 2 }
  )
  if (assignments.some((assignment) => assignment.id !== store.id)) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Canal de vendas associado a mais de uma loja"
    )
  }
}

export async function resolveTenantContext(
  scope: {
    resolve: <T>(name: string) => T
  },
  tenantSlug?: string | null,
  headers?: Record<string, string | string[] | undefined>
): Promise<ResolvedTenantContext> {
  const headerSlug = Array.isArray(headers?.["x-mystore-tenant"])
    ? headers?.["x-mystore-tenant"]?.[0]
    : headers?.["x-mystore-tenant"]
  const hasExplicitSlug = typeof tenantSlug === "string"
  const hasHeaderSlug = typeof headerSlug === "string"
  const explicitSlug = tenantSlug?.trim().toLowerCase()
  const normalizedHeaderSlug =
    hasHeaderSlug ? headerSlug.trim().toLowerCase() : undefined
  if (
    (hasExplicitSlug && !explicitSlug) ||
    (hasHeaderSlug && !normalizedHeaderSlug)
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Identificador da loja invalido"
    )
  }
  if (explicitSlug && normalizedHeaderSlug && explicitSlug !== normalizedHeaderSlug) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Tenant solicitado nao corresponde ao contexto do pedido"
    )
  }
  const normalizedSlug =
    (normalizedHeaderSlug ||
      explicitSlug ||
      process.env.DEFAULT_MYSTORE_SLUG ||
      "myshop")
      .trim()
      .toLowerCase()

  if (!isValidTenantSlug(normalizedSlug)) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Identificador da loja invalido"
    )
  }

  const service =
    scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const stores = await service.listMyshopStores(
    { slug: normalizedSlug },
    {
      select: [
        "id",
        "name",
        "slug",
        "status",
        "sales_channel_id",
        "primary_domain",
      ],
      take: 1,
    }
  )

  const store = stores[0]
  if (
    !store ||
    store.status !== "active" ||
    !isValidTenantSlug(store.slug) ||
    store.slug !== normalizedSlug
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Loja nao encontrada ou suspensa"
    )
  }

  await validateTenantSalesChannelOwnership(scope, service, store)

  return store as ResolvedTenantContext
}
