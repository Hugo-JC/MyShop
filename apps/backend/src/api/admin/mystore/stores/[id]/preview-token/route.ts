import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { signPreviewToken } from "../../../../../../lib/security"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../modules/myshop/service"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { id } = req.params
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const store = await myshopService.retrieveMyshopStore(id).catch(() => null)
  if (!store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${id}' nao encontrada`
    )
  }

  const token = signPreviewToken(store.id, store.slug, 900)
  return res.status(200).json({
    store_id: store.id,
    slug: store.slug,
    preview_token: token,
    expires_in_seconds: 900,
  })
}
