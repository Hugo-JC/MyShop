import {
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { validateExternalVideoUrl } from "../../../lib/media-validation"
import { validateStoreSlug } from "../../../lib/tenant-slug"

export const ListStoresQuerySchema = z.object({
  status: z.enum(["active", "suspended"]).optional(),
  slug: z.string().trim().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  publications_limit: z.coerce.number().int().min(0).max(20).optional(),
  include_installation: z.enum(["true", "false"]).optional(),
})
export type ListStoresQuerySchema = z.infer<typeof ListStoresQuerySchema>

export const OverviewQuerySchema = z.object({
  store_id: z.string().trim().min(1).max(128).optional(),
})
export type OverviewQuerySchema = z.infer<typeof OverviewQuerySchema>

export const AnalyticsQuerySchema = z.object({
  store_id: z.string().trim().min(1).max(128).optional(),
  range: z.enum(["today", "7d", "30d"]).optional(),
  currency: z.string().trim().min(3).max(3).transform((v) => v.toUpperCase()).optional(),
})
export type AnalyticsQuerySchema = z.infer<typeof AnalyticsQuerySchema>

export const ListStorePublicationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  include_snapshots: z.enum(["true", "false"]).optional(),
})
export type ListStorePublicationsQuerySchema = z.infer<
  typeof ListStorePublicationsQuerySchema
>

export const ListThemesQuerySchema = z.object({
  release_status: z.enum(["draft", "published", "archived"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})
export type ListThemesQuerySchema = z.infer<typeof ListThemesQuerySchema>

export const ProvisionStoreSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .transform((val) => val.replace(/\s+/g, " "))
    .refine(
      (val) => val.length >= 2 && val.length <= 40,
      "O nome da loja deve ter entre 2 e 40 caracteres."
    ),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(48)
    .superRefine((val, ctx) => {
      const check = validateStoreSlug(val, { strictLowercase: true })
      if (!check.valid) {
        ctx.addIssue({
          code: "custom",
          message: check.reason,
        })
      }
    })
    .transform((val) => val.toLowerCase()),
  primary_domain: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(
      /^(?=.{1,120}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/,
      "Dominio principal invalido (use apenas hostname, sem http:// ou caminhos)."
    )
    .transform((val) => val.toLowerCase()),
  theme_id: z.string().trim().optional(),
  theme_version: z.string().trim().optional(),
  tagline: z.string().trim().max(120).optional(),
  category: z.string().trim().max(40).optional(),
  default_country_code: z
    .string()
    .trim()
    .min(2)
    .max(2)
    .regex(/^[a-zA-Z]{2}$/, "Codigo de pais deve ter 2 letras ISO")
    .transform((val) => val.toLowerCase())
    .optional(),
})
export type ProvisionStoreSchema = z.infer<typeof ProvisionStoreSchema>

export const UpdateStoreSchema = z.object({
  name: z
    .string()
    .trim()
    .transform((val) => val.replace(/\s+/g, " "))
    .refine(
      (val) => val.length >= 2 && val.length <= 40,
      "O nome da loja deve ter entre 2 e 40 caracteres."
    )
    .optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(48)
    .superRefine((val, ctx) => {
      const check = validateStoreSlug(val, { strictLowercase: true })
      if (!check.valid) {
        ctx.addIssue({
          code: "custom",
          message: check.reason,
        })
      }
    })
    .transform((val) => val.toLowerCase())
    .optional(),
  primary_domain: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(
      /^(?=.{1,120}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/,
      "Dominio principal invalido (use apenas hostname, sem http:// ou caminhos)."
    )
    .transform((val) => val.toLowerCase())
    .optional(),
  default_country_code: z
    .string()
    .trim()
    .min(2)
    .max(2)
    .regex(/^[a-zA-Z]{2}$/, "Codigo de pais deve ter 2 letras ISO")
    .transform((val) => val.toLowerCase())
    .optional(),
})
export type UpdateStoreSchema = z.infer<typeof UpdateStoreSchema>

export const UpdateStoreStatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
})
export type UpdateStoreStatusSchema = z.infer<typeof UpdateStoreStatusSchema>

export const UpdateDraftSchema = z.object({
  settings: z.record(z.string(), z.unknown()),
  sections: z.array(z.record(z.string(), z.unknown())),
})
export type UpdateDraftSchema = z.infer<typeof UpdateDraftSchema>

export const SwitchThemeSchema = z.object({
  theme_id: z.string().trim().min(1),
  theme_version: z.string().trim().min(1),
  publish_immediately: z.boolean().optional(),
})
export type SwitchThemeSchema = z.infer<typeof SwitchThemeSchema>

export const RollbackThemeSchema = z.object({
  publication_id: z.string().trim().min(1),
})
export type RollbackThemeSchema = z.infer<typeof RollbackThemeSchema>

export const ValidateThemeSchema = z.object({
  settings: z.record(z.string(), z.unknown()),
  sections: z.array(z.record(z.string(), z.unknown())),
})
export type ValidateThemeSchema = z.infer<typeof ValidateThemeSchema>

export const RetryQueueSchema = z.object({
  queue: z.enum(["theme-snapshots", "wishlist-analytics", "cart-recovery"]),
})
export type RetryQueueSchema = z.infer<typeof RetryQueueSchema>

export const NotifyOrderSchema = z.object({
  channel: z.enum(["whatsapp", "email"]),
  template: z
    .enum([
      "order-confirmation",
      "order-receipt",
      "payment-reference",
      "shipment-created",
      "cart-recovery",
      "merchant-new-order",
      "order-completed",
      "manual-test",
    ])
    .default("order-confirmation"),
  to: z.string().trim().min(3).max(160).optional(),
})
export type NotifyOrderSchema = z.infer<typeof NotifyOrderSchema>

export const StoreWhatsAppSettingsSchema = z.strictObject({
  whatsapp_phone: z.string().trim().max(40).optional().default(""),
  alert_email: z
    .union([z.literal(""), z.string().trim().email().max(160)])
    .optional()
    .default(""),
  auto_alert_enabled: z.boolean().optional().default(true),
})
export type StoreWhatsAppSettingsSchema = z.infer<
  typeof StoreWhatsAppSettingsSchema
>

export const OrderAlertsQuerySchema = z.object({
  store_id: z.string().trim().min(1).max(128).optional(),
  since: z.string().trim().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
})
export type OrderAlertsQuerySchema = z.infer<typeof OrderAlertsQuerySchema>

export const CompleteOrderFlowSchema = z.strictObject({
  notify_customer: z.boolean().optional().default(true),
  tracking_number: z.string().trim().max(120).optional(),
  note: z.string().trim().max(500).optional(),
})
export type CompleteOrderFlowSchema = z.infer<typeof CompleteOrderFlowSchema>

export const UploadMediaSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  mime_type: z.string().trim().min(3).max(80),
  content_base64: z.string().min(4).max(6_500_000),
  store_slug: z.string().trim().min(2).max(64),
  folder: z.enum(["products", "brand", "hero", "editorial", "themes"]).optional(),
  product_id: z.string().trim().min(1).max(96).optional(),
  entity_id: z.string().trim().min(1).max(96).optional(),
})
export type UploadMediaSchema = z.infer<typeof UploadMediaSchema>

export const DeleteMediaSchema = z.strictObject({
  store_slug: z.string().trim().min(2).max(64),
  url: z.string().trim().max(1000).optional(),
  key: z.string().trim().max(512).optional(),
})
export type DeleteMediaSchema = z.infer<typeof DeleteMediaSchema>

export const PresignUploadsSchema = z.strictObject({
  store_slug: z.string().trim().min(2).max(64),
  folder: z
    .enum([
      "products",
      "brand",
      "hero",
      "editorial",
      "themes",
      "invoices",
      "digital",
      "documents",
    ])
    .optional(),
  product_id: z.string().trim().min(1).max(96).optional(),
  entity_id: z.string().trim().min(1).max(96).optional(),
  visibility: z.enum(["public", "private"]).optional(),
  files: z
    .array(
      z.strictObject({
        client_id: z.string().trim().min(1).max(128).optional(),
        filename: z.string().trim().min(1).max(160),
        mime_type: z.string().trim().min(3).max(80),
        size_bytes: z.number().int().positive().max(10 * 1024 * 1024),
      })
    )
    .min(1)
    .max(8),
})
export type PresignUploadsSchema = z.infer<typeof PresignUploadsSchema>

export const PrivateFileUrlSchema = z.strictObject({
  store_id: z.string().trim().min(1).max(128),
  key: z.string().trim().min(5).max(512),
  expires_in_seconds: z.number().int().min(60).max(900).optional(),
})
export type PrivateFileUrlSchema = z.infer<typeof PrivateFileUrlSchema>

export const CreateStoreProductSchema = z.strictObject({
  store_id: z.string().trim().min(1).max(128),
  title: z.string().trim().min(2).max(160),
  handle: z.string().trim().max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  status: z.enum(["draft", "published"]).default("draft"),
  thumbnail: z.string().trim().max(1000).nullable().optional(),
  images: z.array(z.string().trim().min(1).max(1000)).max(8).default([]),
  weight_grams: z.number().nonnegative().optional(),
  vendor: z.string().trim().max(160).optional(),
  product_type: z.string().trim().max(120).optional(),
  collection_title: z.string().trim().max(160).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  compare_at_aoa: z.number().nonnegative().nullable().optional(),
  cost_aoa: z.number().nonnegative().nullable().optional(),
  seo_title: z.string().trim().max(70).optional(),
  seo_description: z.string().trim().max(160).optional(),
  video_urls: z
    .array(
      z.string().trim().url().refine(
        (value) => validateExternalVideoUrl(value).ok,
        "URL de vídeo não permitido."
      )
    )
    .max(8)
    .optional(),
  sku: z.string().trim().max(80).optional(),
  price_aoa: z.number().nonnegative().default(0),
})
export type CreateStoreProductSchema = z.infer<typeof CreateStoreProductSchema>

export const ProductListQuerySchema = z.object({
  store_id: z.string().trim().min(1).max(128),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})
export type ProductListQuerySchema = z.infer<typeof ProductListQuerySchema>

export const InventoryQuerySchema = z.object({
  store_id: z.string().trim().min(1).max(128),
})
export type InventoryQuerySchema = z.infer<typeof InventoryQuerySchema>

export const UpdateStoreInventorySchema = z.strictObject({
  store_id: z.string().trim().min(1).max(128),
  inventory_item_id: z.string().trim().min(1).max(128),
  location_id: z.string().trim().min(1).max(128),
  stocked_quantity: z.number().int().min(0),
})
export type UpdateStoreInventorySchema = z.infer<
  typeof UpdateStoreInventorySchema
>

export const MarketplaceApplySchema = z.object({
  store_id: z.string().trim().min(1),
  theme_id: z.string().trim().min(1),
  theme_version: z.string().trim().min(1).optional(),
  publish_immediately: z.boolean().optional(),
})
export type MarketplaceApplySchema = z.infer<typeof MarketplaceApplySchema>

export const SetActiveStoreSchema = z.object({
  store_id: z.string().trim().min(1).max(128),
})
export type SetActiveStoreSchema = z.infer<typeof SetActiveStoreSchema>

export const MoveProductStoreSchema = z.object({
  target_store_id: z.string().trim().min(1).max(128),
})
export type MoveProductStoreSchema = z.infer<typeof MoveProductStoreSchema>

export const adminMystoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/mystore/active-store",
    method: "POST",
    middlewares: [validateAndTransformBody(SetActiveStoreSchema)],
  },
  {
    matcher: "/admin/mystore/products/:id/store",
    method: "POST",
    middlewares: [validateAndTransformBody(MoveProductStoreSchema)],
  },
  {
    matcher: "/admin/mystore/overview",
    method: "GET",
    middlewares: [validateAndTransformQuery(OverviewQuerySchema, {})],
  },
  {
    matcher: "/admin/mystore/analytics",
    method: "GET",
    middlewares: [validateAndTransformQuery(AnalyticsQuerySchema, {})],
  },
  {
    matcher: "/admin/mystore/stores",
    method: "GET",
    middlewares: [validateAndTransformQuery(ListStoresQuerySchema, {})],
  },
  {
    matcher: "/admin/mystore/stores",
    method: "POST",
    middlewares: [validateAndTransformBody(ProvisionStoreSchema)],
  },
  {
    matcher: "/admin/mystore/stores/:id",
    method: "PATCH",
    middlewares: [validateAndTransformBody(UpdateStoreSchema)],
  },
  {
    matcher: "/admin/mystore/stores/:id/publications",
    method: "GET",
    middlewares: [
      validateAndTransformQuery(ListStorePublicationsQuerySchema, {}),
    ],
  },
  {
    matcher: "/admin/mystore/themes",
    method: "GET",
    middlewares: [validateAndTransformQuery(ListThemesQuerySchema, {})],
  },
  {
    matcher: "/admin/mystore/themes/validate",
    method: "POST",
    middlewares: [validateAndTransformBody(ValidateThemeSchema)],
  },
  {
    matcher: "/admin/mystore/stores/:id/theme/draft",
    method: "POST",
    middlewares: [validateAndTransformBody(UpdateDraftSchema)],
  },
  {
    matcher: "/admin/mystore/stores/:id/theme/switch",
    method: "POST",
    middlewares: [validateAndTransformBody(SwitchThemeSchema)],
  },
  {
    matcher: "/admin/mystore/stores/:id/theme/rollback",
    method: "POST",
    middlewares: [validateAndTransformBody(RollbackThemeSchema)],
  },
  {
    matcher: "/admin/mystore/stores/:id/status",
    method: "POST",
    middlewares: [validateAndTransformBody(UpdateStoreStatusSchema)],
  },
  {
    matcher: "/admin/mystore/health",
    method: "POST",
    middlewares: [validateAndTransformBody(RetryQueueSchema)],
  },
  {
    matcher: "/admin/mystore/stores/:id/whatsapp",
    method: "POST",
    bodyParser: { sizeLimit: "16kb" },
    middlewares: [validateAndTransformBody(StoreWhatsAppSettingsSchema)],
  },
  {
    matcher: "/admin/mystore/orders/alerts",
    method: "GET",
    middlewares: [validateAndTransformQuery(OrderAlertsQuerySchema, {})],
  },
  {
    matcher: "/admin/mystore/orders/:id/complete-flow",
    method: "POST",
    bodyParser: { sizeLimit: "16kb" },
    middlewares: [validateAndTransformBody(CompleteOrderFlowSchema)],
  },
  {
    matcher: "/admin/mystore/orders/:id/notify",
    method: "POST",
    middlewares: [validateAndTransformBody(NotifyOrderSchema)],
  },
  {
    matcher: "/admin/mystore/uploads/presign",
    method: "POST",
    middlewares: [validateAndTransformBody(PresignUploadsSchema)],
  },
  {
    matcher: "/admin/mystore/uploads/private-url",
    method: "POST",
    middlewares: [validateAndTransformBody(PrivateFileUrlSchema)],
  },
  {
    matcher: "/admin/mystore/uploads",
    method: "POST",
    bodyParser: { sizeLimit: "7mb" },
    middlewares: [validateAndTransformBody(UploadMediaSchema)],
  },
  {
    matcher: "/admin/mystore/uploads",
    method: "DELETE",
    middlewares: [validateAndTransformBody(DeleteMediaSchema)],
  },
  {
    matcher: "/admin/mystore/products",
    method: "GET",
    middlewares: [validateAndTransformQuery(ProductListQuerySchema, {})],
  },
  {
    matcher: "/admin/mystore/products",
    method: "POST",
    middlewares: [validateAndTransformBody(CreateStoreProductSchema)],
  },
  {
    matcher: "/admin/mystore/inventory",
    method: "GET",
    middlewares: [validateAndTransformQuery(InventoryQuerySchema, {})],
  },
  {
    matcher: "/admin/mystore/inventory",
    method: "POST",
    middlewares: [validateAndTransformBody(UpdateStoreInventorySchema)],
  },
  {
    matcher: "/admin/mystore/marketplace/apply",
    method: "POST",
    middlewares: [validateAndTransformBody(MarketplaceApplySchema)],
  },
]
