import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { cache } from "react"
import { getSharedCacheOptions } from "./cookies"

export const listCategories = cache(async (query?: Record<string, unknown>) => {
  const next = getSharedCacheOptions(["categories:shared"], 120)

  const limit = query?.limit || 100

  return sdk.client
    .fetch<{ product_categories: HttpTypes.StoreProductCategory[] }>(
      "/store/product-categories",
      {
        query: {
          fields:
            "*category_children, *products, *parent_category, *parent_category.parent_category",
          limit,
          ...query,
        },
        next,
      }
    )
    .then(({ product_categories }) => product_categories)
})

export const getCategoryByHandle = cache(async (categoryHandle: string[]) => {
  const handle = `${categoryHandle.join("/")}`

  const next = getSharedCacheOptions(["categories:shared"], 120)

  return sdk.client
    .fetch<HttpTypes.StoreProductCategoryListResponse>(
      `/store/product-categories`,
      {
        query: {
          fields: "*category_children, *products",
          handle,
        },
        next,
      }
    )
    .then(({ product_categories }) => product_categories[0])
})
