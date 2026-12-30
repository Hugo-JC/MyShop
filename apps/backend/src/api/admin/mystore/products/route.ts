import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  createProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { promoteProductStagingMedia } from "../../../../lib/product-media-promotion"
import {
  dedupeImageUrls,
  pickUniqueStoreHandle,
  slugifyProductHandle,
} from "../../../../lib/product-handle"
import {
  getDisplayTaxonomyValue,
  pickUniqueTaxonomyHandle,
  resolveUniqueTaxonomyValue,
} from "../../../../lib/taxonomy-scope"
import {
  maskProductSkusInPayload,
  resolveUniqueStoreSku,
  type SkuVariantSnapshot,
} from "../../../../lib/product-sku"
import { publishStoreEvent } from "../../../../lib/realtime-events"
import { ensureChannelLinkedToStockLocation } from "../../../../lib/store-channel-repair"
import { getAdminActorId, isStoreOwnedBy } from "../../../../lib/store-ownership"
import { resolveTenantBySlug } from "../../../../lib/tenant-resolution"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import type { CreateStoreProductSchema } from "../middlewares"
import type { ProductListQuerySchema } from "../middlewares"

function isSafeImageUrl(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//")) {
    return !/[<>]|javascript:|data:|vbscript:/i.test(value)
  }
  try {
    const parsed = new URL(value)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

export async function GET(
  req: AuthenticatedMedusaRequest<never, ProductListQuerySchema>,
  res: MedusaResponse
) {
  const userId = getAdminActorId(req)
  if (!userId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: req.validatedQuery.store_id, owner_user_id: userId },
    {
      select: ["id", "slug", "owner_user_id", "sales_channel_id"],
      take: 1,
    }
  )
  if (!isStoreOwnedBy(store, userId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }

  const tenant = await resolveTenantBySlug(myshopService, store.slug, {
    scope: req.scope,
  })
  if (!tenant.ok || tenant.store.id !== store.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      tenant.ok ? "Loja invalida." : tenant.message
    )
  }
  if (!store.sales_channel_id) {
    return res.json({ products: [] })
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "handle",
      "description",
      "status",
      "thumbnail",
      "images.id",
      "images.url",
      "weight",
      "updated_at",
      "metadata",
      "collection_id",
      "collection.title",
      "type.value",
      "tags.value",
      "sales_channels.id",
      "sales_channels.name",
      "variants.id",
      "variants.sku",
      "variants.inventory_quantity",
      "variants.prices.amount",
      "variants.prices.currency_code",
    ],
    filters: { sales_channels: { id: store.sales_channel_id } },
    pagination: {
      take: req.validatedQuery.limit ?? 100,
      order: { created_at: "DESC" },
    },
  })
  const products = (data ?? []) as Array<{
    sales_channels?: Array<{ id?: string | null }> | null
  }>

  const responsePayload = {
    products: products.filter((product) => {
      const channels = product.sales_channels ?? []
      return (
        channels.length === 1 && channels[0]?.id === store.sales_channel_id
      )
    }),
  }
  return res.json(maskProductSkusInPayload(responsePayload))
}

export async function POST(
  req: AuthenticatedMedusaRequest<CreateStoreProductSchema>,
  res: MedusaResponse
) {
  const userId = getAdminActorId(req)
  if (!userId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const body = req.validatedBody
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: body.store_id, owner_user_id: userId },
    {
      select: ["id", "slug", "owner_user_id", "sales_channel_id"],
      take: 1,
    }
  )
  if (!isStoreOwnedBy(store, userId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }

  const tenant = await resolveTenantBySlug(myshopService, store.slug, {
    scope: req.scope,
  })
  if (!tenant.ok || tenant.store.id !== store.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      tenant.ok ? "Loja invalida." : tenant.message
    )
  }

  if (!store.sales_channel_id) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "A loja nao possui canal de vendas configurado."
    )
  }

  const images = dedupeImageUrls(body.images)
  const thumbnail = body.thumbnail?.trim() || images[0]
  if (
    images.some((image) => !isSafeImageUrl(image)) ||
    (thumbnail && !isSafeImageUrl(thumbnail))
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Uma ou mais URLs de imagem sao invalidas."
    )
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  // Guarantee the store's sales channel has a linked stock location so shipping
  // options and add-to-cart work immediately for newly created/recreated stores.
  try {
    await ensureChannelLinkedToStockLocation(req.scope, store.sales_channel_id)
  } catch (err) {
    console.error(
      "[mystore/products] Failed to verify stock location link:",
      err instanceof Error ? err.message : err
    )
  }

  // Resolve a globally unique, store-scoped handle so identical product names
  // across different stores (or after deleting & recreating a store) never collide.
  const baseHandle =
    slugifyProductHandle(body.handle) || slugifyProductHandle(body.title) || "produto"
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["handle"],
    filters: { handle: { $like: `${baseHandle}%` } },
    pagination: { take: 200 },
  })
  const resolvedHandle = pickUniqueStoreHandle({
    desiredHandle: body.handle,
    title: body.title,
    storeSlug: store.slug,
    existingHandles: ((existingProducts ?? []) as Array<{ handle?: string | null }>)
      .map((p) => p.handle)
      .filter((h): h is string => Boolean(h)),
  })

  // Resolve a per-store unique SKU so two stores can both use e.g. "CAM-001"
  // while duplicates inside the SAME store are rejected clearly.
  let dbSku: string | undefined = undefined
  let displaySku: string | undefined = undefined
  if (body.sku?.trim()) {
    const rawSku = body.sku.trim()
    const { data: skuRows } = await query.graph({
      entity: "variant",
      fields: [
        "id",
        "sku",
        "metadata",
        "product.metadata",
        "product.sales_channels.id",
      ],
      filters: { sku: { $ilike: `${rawSku}%` } },
      pagination: { take: 200 },
    })
    const snapshots: SkuVariantSnapshot[] = (
      (skuRows ?? []) as Array<{
        id?: string
        sku?: string | null
        metadata?: Record<string, unknown> | null
        product?: {
          metadata?: Record<string, unknown> | null
          sales_channels?: Array<{ id?: string | null } | null> | null
        } | null
      }>
    ).map((row) => ({
      id: row.id ?? null,
      sku: row.sku ?? null,
      metadata: row.metadata ?? null,
      storeId:
        typeof row.product?.metadata?.myshop_store_id === "string"
          ? row.product.metadata.myshop_store_id
          : null,
      salesChannelIds: (row.product?.sales_channels ?? [])
        .map((c) => c?.id)
        .filter((id): id is string => Boolean(id)),
    }))
    const skuResult = resolveUniqueStoreSku({
      desiredSku: rawSku,
      storeId: store.id,
      storeSlug: store.slug,
      salesChannelId: store.sales_channel_id,
      existingVariants: snapshots,
    })
    if (!skuResult.ok) {
      throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, skuResult.message)
    }
    dbSku = skuResult.dbSku
    displaySku = skuResult.displaySku
  }

  // Resolve store-scoped product_type, collection, and product_tags so they
  // belong strictly to this store and get purged when the store is deleted.
  const productService = req.scope.resolve(Modules.PRODUCT)
  const storeMeta = {
    myshop_store_id: store.id,
    myshop_store_slug: store.slug,
  }

  let resolvedTypeId: string | undefined
  if (body.product_type?.trim()) {
    const typeVal = body.product_type.trim()
    const { data: existingTypes } = await query.graph({
      entity: "product_type",
      fields: ["id", "value", "metadata"],
    })
    const typeRows = (existingTypes ?? []) as Array<{
      id?: string
      value?: string | null
      metadata?: Record<string, unknown> | null
    }>
    const ownType = typeRows.find(
      (t) =>
        t.metadata?.myshop_store_id === store.id &&
        getDisplayTaxonomyValue(t.value, t.metadata).toLowerCase() ===
          typeVal.toLowerCase()
    )
    if (ownType?.id) {
      resolvedTypeId = ownType.id
    } else {
      const uniqueType = resolveUniqueTaxonomyValue({
        desiredValue: typeVal,
        storeId: store.id,
        storeSlug: store.slug,
        existingRows: typeRows,
      })
      const dbTypeValue = uniqueType.ok ? uniqueType.dbValue : typeVal
      const createdType = await productService.createProductTypes({
        value: dbTypeValue,
        metadata: { ...storeMeta, myshop_value: typeVal },
      })
      resolvedTypeId = createdType.id
    }
  }

  let resolvedCollectionId: string | undefined
  if (body.collection_title?.trim()) {
    const colTitle = body.collection_title.trim()
    const { data: allCols } = await query.graph({
      entity: "product_collection",
      fields: ["id", "title", "handle", "metadata"],
    })
    const colRows = (allCols ?? []) as Array<{
      id?: string
      title?: string
      handle?: string | null
      metadata?: Record<string, unknown> | null
    }>
    const ownCol = colRows.find(
      (c) =>
        c.metadata?.myshop_store_id === store.id &&
        (c.title || "").trim().toLowerCase() === colTitle.toLowerCase()
    )
    if (ownCol?.id) {
      resolvedCollectionId = ownCol.id
    } else {
      const handle = pickUniqueTaxonomyHandle({
        label: colTitle,
        storeSlug: store.slug,
        existingHandles: colRows
          .map((c) => c.handle)
          .filter((h): h is string => Boolean(h)),
      })
      const createdCol = await productService.createProductCollections({
        title: colTitle,
        handle,
        metadata: storeMeta,
      })
      resolvedCollectionId = createdCol.id
    }
  }

  let resolvedTagIds: string[] | undefined
  if (body.tags?.length) {
    const cleanTags = Array.from(
      new Set(body.tags.map((t) => t.trim()).filter(Boolean))
    )
    if (cleanTags.length > 0) {
      const { data: existingTags } = await query.graph({
        entity: "product_tag",
        fields: ["id", "value", "metadata"],
      })
      const tagRows = (existingTags ?? []) as Array<{
        id?: string
        value?: string | null
        metadata?: Record<string, unknown> | null
      }>
      const ids: string[] = []
      for (const value of cleanTags) {
        const ownTag = tagRows.find(
          (t) =>
            t.metadata?.myshop_store_id === store.id &&
            getDisplayTaxonomyValue(t.value, t.metadata).toLowerCase() ===
              value.toLowerCase()
        )
        if (ownTag?.id) {
          ids.push(ownTag.id)
        } else {
          const uniqueTag = resolveUniqueTaxonomyValue({
            desiredValue: value,
            storeId: store.id,
            storeSlug: store.slug,
            existingRows: tagRows,
          })
          const dbTagValue = uniqueTag.ok ? uniqueTag.dbValue : value
          // Medusa 2.24.2 product_tag model stores metadata JSON, though CreateProductTagDTO omits it
          const createdTag = await productService.createProductTags({
            value: dbTagValue,
            metadata: { ...storeMeta, myshop_value: value },
          } as Parameters<typeof productService.createProductTags>[0] extends (infer _U)[] ? never : { value: string; metadata: Record<string, unknown> })
          tagRows.push({
            id: createdTag.id,
            value: dbTagValue,
            metadata: { ...storeMeta, myshop_value: value },
          })
          ids.push(createdTag.id)
        }
      }
      resolvedTagIds = ids
    }
  }

  const metadata: Record<string, unknown> = {
    ...storeMeta,
  }
  if (body.vendor) metadata.vendor = body.vendor
  if (body.compare_at_aoa != null) metadata.compare_at_aoa = body.compare_at_aoa
  if (body.cost_aoa != null) metadata.cost_aoa = body.cost_aoa
  if (body.seo_title) metadata.seo_title = body.seo_title
  if (body.seo_description) metadata.seo_description = body.seo_description
  if (body.video_urls?.length) metadata.video_urls = body.video_urls

  const { result } = await createProductsWorkflow(req.scope).run({
    input: {
      products: [
        {
          title: body.title,
          handle: resolvedHandle,
          description: body.description,
          status: body.status,
          thumbnail,
          images: images.map((url) => ({ url })),
          weight: body.weight_grams,
          type_id: resolvedTypeId,
          collection_id: resolvedCollectionId,
          tag_ids: resolvedTagIds,
          metadata,
          sales_channels: [{ id: store.sales_channel_id }],
          options: [{ title: "Padrão", values: ["Único"] }],
          variants: [
            {
              title: "Padrão",
              sku: dbSku,
              metadata: displaySku
                ? { myshop_sku: displaySku, myshop_store_id: store.id }
                : { myshop_store_id: store.id },
              manage_inventory: false,
              allow_backorder: false,
              options: { Padrão: "Único" },
              prices: [
                {
                  currency_code: "aoa",
                  amount: body.price_aoa,
                },
              ],
            },
          ],
        },
      ],
    },
  })

  const created = result[0]
  const promoted = await promoteProductStagingMedia({
    storeId: store.id,
    productId: created.id,
    images,
    thumbnail,
  })
  if (promoted.changed) {
    try {
      await updateProductsWorkflow(req.scope).run({
        input: {
          products: [
            {
              id: created.id,
              thumbnail: promoted.thumbnail ?? undefined,
              images: promoted.images.map((url) => ({ url })),
            },
          ],
        },
      })
    } catch (err) {
      console.error(
        "[mystore/products] Failed to update product URLs after staging promotion:",
        err instanceof Error ? err.message : err
      )
    }
  }
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "handle",
      "description",
      "status",
      "thumbnail",
      "images.id",
      "images.url",
      "weight",
      "updated_at",
      "metadata",
      "collection_id",
      "collection.title",
      "type.value",
      "tags.value",
      "variants.id",
      "variants.sku",
      "variants.metadata",
      "variants.manage_inventory",
      "sales_channels.id",
    ],
    filters: { id: created.id },
  })

  publishStoreEvent({
    storeId: store.id,
    type: "product.created",
    entityId: created.id,
  })

  return res.status(201).json(
    maskProductSkusInPayload({ product: data?.[0] ?? created })
  )
}
