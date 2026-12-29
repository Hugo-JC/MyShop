import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createProductsWorkflow } from "@medusajs/medusa/core-flows"
import {
  dedupeImageUrls,
  pickUniqueStoreHandle,
  slugifyProductHandle,
} from "../../../../lib/product-handle"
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

  return res.json({
    products: products.filter((product) => {
      const channels = product.sales_channels ?? []
      return (
        channels.length === 1 && channels[0]?.id === store.sales_channel_id
      )
    }),
  })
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

  const metadata: Record<string, unknown> = {
    myshop_store_id: store.id,
    myshop_store_slug: store.slug,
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
          metadata,
          sales_channels: [{ id: store.sales_channel_id }],
          options: [{ title: "Padrão", values: ["Único"] }],
          variants: [
            {
              title: "Padrão",
              sku: body.sku,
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
      "variants.id",
      "variants.sku",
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

  return res.status(201).json({ product: data?.[0] ?? created })
}
