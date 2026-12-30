import {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

type RawCartRecord = {
  id: string
  customer_id?: string | null
  sales_channel_id?: string | null
  currency_code?: string | null
  region_id?: string | null
  completed_at?: string | null
  updated_at?: string | null
  subtotal?: number | null
  total?: number | null
  items?: Array<{
    id: string
    title?: string | null
    product_id?: string | null
    product_handle?: string | null
    variant_id?: string | null
    thumbnail?: string | null
    quantity?: number | null
    unit_price?: number | null
    total?: number | null
  }>
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const authContext = (req as Partial<AuthenticatedMedusaRequest>).auth_context
  const customerId =
    authContext?.actor_id &&
    (!authContext.actor_type || authContext.actor_type === "customer")
      ? authContext.actor_id
      : null

  if (!customerId) {
    return res.status(200).json({ carts: [] })
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "customer_id",
      "sales_channel_id",
      "currency_code",
      "region_id",
      "completed_at",
      "updated_at",
      "subtotal",
      "total",
      "items.id",
      "items.title",
      "items.product_id",
      "items.product_handle",
      "items.variant_id",
      "items.thumbnail",
      "items.quantity",
      "items.unit_price",
      "items.total",
    ],
    filters: {
      customer_id: customerId,
    },
  })

  const activeCarts = ((data ?? []) as RawCartRecord[]).filter(
    (cart) => !cart.completed_at && Array.isArray(cart.items) && cart.items.length > 0
  )

  if (activeCarts.length === 0) {
    return res.status(200).json({ carts: [] })
  }

  const salesChannelIds = Array.from(
    new Set(
      activeCarts
        .map((c) => c.sales_channel_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    )
  )

  const storeByChannel = new Map<
    string,
    { id: string; name: string; slug: string; primary_domain: string | null }
  >()

  if (salesChannelIds.length > 0) {
    const stores = await myshopService.listMyshopStores(
      { sales_channel_id: salesChannelIds },
      {
        select: ["id", "name", "slug", "primary_domain", "sales_channel_id"],
        take: 50,
      }
    )
    for (const store of stores) {
      if (store.sales_channel_id) {
        storeByChannel.set(store.sales_channel_id, {
          id: store.id,
          name: store.name,
          slug: store.slug,
          primary_domain: store.primary_domain ?? null,
        })
      }
    }
  }

  const carts = activeCarts
    .sort((a, b) => {
      const ta = a.updated_at ? Date.parse(a.updated_at) : 0
      const tb = b.updated_at ? Date.parse(b.updated_at) : 0
      return tb - ta
    })
    .map((cart) => {
      const store = cart.sales_channel_id
        ? storeByChannel.get(cart.sales_channel_id)
        : undefined
      const items = (cart.items ?? []).map((item) => ({
        id: item.id,
        title: item.title ?? "Produto",
        product_id: item.product_id ?? null,
        product_handle: item.product_handle ?? null,
        variant_id: item.variant_id ?? null,
        thumbnail: item.thumbnail ?? null,
        quantity: typeof item.quantity === "number" ? item.quantity : 1,
        unit_price: typeof item.unit_price === "number" ? item.unit_price : null,
        total: typeof item.total === "number" ? item.total : null,
      }))
      const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)

      return {
        id: cart.id,
        sales_channel_id: cart.sales_channel_id ?? null,
        store_id: store?.id ?? null,
        store_name: store?.name ?? null,
        store_slug: store?.slug ?? null,
        primary_domain: store?.primary_domain ?? null,
        currency_code: cart.currency_code ?? "aoa",
        region_id: cart.region_id ?? null,
        subtotal: typeof cart.subtotal === "number" ? cart.subtotal : 0,
        total: typeof cart.total === "number" ? cart.total : 0,
        item_count: itemCount,
        updated_at: cart.updated_at ?? null,
        items,
      }
    })

  return res.status(200).json({ carts })
}
