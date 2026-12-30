import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { promoteProductStagingMedia } from "../lib/product-media-promotion"

/**
 * Automatically promotes any `myshop/<store_id>/products/staging/<file>` images
 * into `myshop/<store_id>/products/<product_id>/<file>` for products created
 * through native Admin routes, batch imports, or MCP. Idempotent: skips cleanly
 * if URLs were already promoted synchronously by `/admin/mystore/products`.
 */
export default async function productMediaPromotionSubscriber({
  event,
  container,
}: SubscriberArgs<{ id?: string }>) {
  const productId = event.data?.id
  if (!productId) return

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "thumbnail", "images.url", "metadata"],
    filters: { id: productId },
  })
  const product = data?.[0] as
    | {
        id?: string
        thumbnail?: string | null
        images?: Array<{ url?: string | null }> | null
        metadata?: Record<string, unknown> | null
      }
    | undefined

  if (!product?.id) return
  const storeId =
    typeof product.metadata?.myshop_store_id === "string"
      ? product.metadata.myshop_store_id
      : null
  if (!storeId) return

  const images = (product.images ?? [])
    .map((img) => img?.url)
    .filter((u): u is string => Boolean(u))
  const hasStaging = [...images, product.thumbnail ?? ""].some((url) =>
    url.includes(`/myshop/${storeId}/products/staging/`) ||
    url.includes(`/static/uploads/${storeId}/products/staging/`)
  )
  if (!hasStaging) return

  const promoted = await promoteProductStagingMedia({
    storeId,
    productId: product.id,
    images,
    thumbnail: product.thumbnail ?? null,
  })
  if (!promoted.changed) return

  await updateProductsWorkflow(container).run({
    input: {
      products: [
        {
          id: product.id,
          thumbnail: promoted.thumbnail ?? undefined,
          images: promoted.images.map((url) => ({ url })),
        },
      ],
    },
  })
}

export const config: SubscriberConfig = {
  event: "product.created",
}
