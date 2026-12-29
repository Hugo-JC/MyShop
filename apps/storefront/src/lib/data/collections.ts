"use server"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { cache } from "react"
import { getCurrentTenantSlug, getSharedCacheOptions } from "./cookies"

const retrieveCollectionCached = cache(async (id: string) => {
  const tenantSlug = await getCurrentTenantSlug()
  const next = getSharedCacheOptions([`collections:${tenantSlug}`], 120)

  return await sdk.client
    .fetch<{ collection: HttpTypes.StoreCollection }>(
      `/store/collections/${id}`,
      {
        next,
      }
    )
    .then(({ collection }) => collection)
})

const listCollectionsCached = cache(
  async (
    serializedQuery: string
  ): Promise<{ collections: HttpTypes.StoreCollection[]; count: number }> => {
    const tenantSlug = await getCurrentTenantSlug()
    const next = getSharedCacheOptions([`collections:${tenantSlug}`], 120)
    const parsedQuery = JSON.parse(serializedQuery) as Record<string, string>

    return await sdk.client
      .fetch<{ collections: HttpTypes.StoreCollection[]; count: number }>(
        "/store/collections",
        {
          query: parsedQuery,
          next,
        }
      )
      .then(({ collections }) => ({ collections, count: collections.length }))
  }
)

const getCollectionByHandleCached = cache(
  async (handle: string): Promise<HttpTypes.StoreCollection | null> => {
    const tenantSlug = await getCurrentTenantSlug()
    const next = getSharedCacheOptions([`collections:${tenantSlug}`], 120)

    return await sdk.client
      .fetch<HttpTypes.StoreCollectionListResponse>(`/store/collections`, {
        query: { handle, fields: "*products" },
        next,
      })
      .then(({ collections }) => collections[0] || null)
  }
)

export async function retrieveCollection(id: string) {
  return retrieveCollectionCached(id)
}

export async function listCollections(
  queryParams: Record<string, string> = {}
): Promise<{ collections: HttpTypes.StoreCollection[]; count: number }> {
  const resolvedQuery = {
    ...queryParams,
    limit: queryParams.limit || "100",
    offset: queryParams.offset || "0",
  }
  const sortedEntries = Object.entries(resolvedQuery).sort(([a], [b]) =>
    a.localeCompare(b)
  )
  return listCollectionsCached(JSON.stringify(Object.fromEntries(sortedEntries)))
}

export async function getCollectionByHandle(
  handle: string
): Promise<HttpTypes.StoreCollection | null> {
  return getCollectionByHandleCached(handle)
}
