import {
  MiddlewareRoute,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import {
  ProvisionStoreSchema,
  RollbackThemeSchema,
  SwitchThemeSchema,
  UpdateDraftSchema,
  ValidateThemeSchema,
} from "../mystore/middlewares"

export {
  ProvisionStoreSchema,
  RollbackThemeSchema,
  SwitchThemeSchema,
  UpdateDraftSchema,
  ValidateThemeSchema,
}

export const adminMyshopMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/myshop/stores",
    method: "POST",
    middlewares: [validateAndTransformBody(ProvisionStoreSchema)],
  },
  {
    matcher: "/admin/myshop/themes/validate",
    method: "POST",
    middlewares: [validateAndTransformBody(ValidateThemeSchema)],
  },
  {
    matcher: "/admin/myshop/stores/:id/theme/draft",
    method: "POST",
    middlewares: [validateAndTransformBody(UpdateDraftSchema)],
  },
  {
    matcher: "/admin/myshop/stores/:id/theme/switch",
    method: "POST",
    middlewares: [validateAndTransformBody(SwitchThemeSchema)],
  },
  {
    matcher: "/admin/myshop/stores/:id/theme/rollback",
    method: "POST",
    middlewares: [validateAndTransformBody(RollbackThemeSchema)],
  },
]
