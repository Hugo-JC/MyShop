"use server"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { cache } from "react"
import { getSharedCacheOptions } from "./cookies"

const listRegionsCached = cache(async () => {
  const next = getSharedCacheOptions(["regions:shared"], 300)

  return await sdk.client
    .fetch<{ regions: HttpTypes.StoreRegion[] }>(`/store/regions`, {
      method: "GET",
      next,
    })
    .then(({ regions }) => regions)
})

const retrieveRegionCached = cache(async (id: string) => {
  const next = getSharedCacheOptions(["regions:shared", `region:${id}`], 300)

  return await sdk.client
    .fetch<{ region: HttpTypes.StoreRegion }>(`/store/regions/${id}`, {
      method: "GET",
      next,
    })
    .then(({ region }) => region)
})

export async function listRegions() {
  return listRegionsCached()
}

export async function retrieveRegion(id: string) {
  return retrieveRegionCached(id)
}

export async function getRegion(countryCode: string) {
  const regions = await listRegionsCached()

  if (!regions?.length) {
    return null
  }

  const normalizedCode = countryCode?.trim().toLowerCase()
  for (const region of regions) {
    if (
      region.countries?.some(
        (c) => c?.iso_2?.toLowerCase() === (normalizedCode || "us")
      )
    ) {
      return region
    }
  }

  return regions[0] ?? null
}
