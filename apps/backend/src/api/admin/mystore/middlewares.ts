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
} from "../myshop/middlewares"

export const adminMystoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/mystore/stores",
    method: "POST",
    middlewares: [validateAndTransformBody(ProvisionStoreSchema)],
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
]
