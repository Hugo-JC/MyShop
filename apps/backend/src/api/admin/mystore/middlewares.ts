import {
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { isValidTenantSlug } from "../../../lib/tenant-slugs"

export const ListStoresQuerySchema = z.object({
  status: z.enum(["active", "suspended"]).optional(),
  slug: z.string().trim().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  publications_limit: z.coerce.number().int().min(0).max(20).optional(),
  include_installation: z.enum(["true", "false"]).optional(),
})
export type ListStoresQuerySchema = z.infer<typeof ListStoresQuerySchema>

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

export const ProvisionStoreSchema = z.object({
  name: z.string().trim().min(2).max(40),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug deve usar letras minusculas, numeros e hifens sem separadores vazios"
    )
    .refine(isValidTenantSlug, "Slug reservado ou invalido"),
  primary_domain: z.string().trim().min(3).max(120),
  theme_id: z.string().trim().optional(),
  theme_version: z.string().trim().optional(),
  medusa_store_id: z.string().trim().optional(),
  sales_channel_id: z.string().trim().optional(),
})
export type ProvisionStoreSchema = z.infer<typeof ProvisionStoreSchema>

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

export const adminMystoreMiddlewares: MiddlewareRoute[] = [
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
    matcher: "/admin/mystore/health",
    method: "POST",
    middlewares: [validateAndTransformBody(RetryQueueSchema)],
  },
]
