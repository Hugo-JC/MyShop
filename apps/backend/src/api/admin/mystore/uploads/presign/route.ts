import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getBackendEnv, getStorageConfig } from "../../../../../lib/env"
import { getAdminActorId, isStoreOwnedBy } from "../../../../../lib/store-ownership"
import { validateStoreSlug } from "../../../../../lib/tenant-slug"
import { createTigrisPresignedPutUrl } from "../../../../../lib/tigris-storage"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import type { PresignUploadsSchema } from "../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<PresignUploadsSchema>,
  res: MedusaResponse
) {
  const userId = getAdminActorId(req)
  if (!userId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const {
    store_slug: storeSlug,
    folder,
    product_id: productId,
    entity_id: entityId,
    visibility,
    files,
  } = req.validatedBody
  const slugCheck = validateStoreSlug(storeSlug)
  if (!slugCheck.valid) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, slugCheck.reason)
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { slug: slugCheck.normalized, owner_user_id: userId },
    { select: ["id", "slug", "owner_user_id"], take: 1 }
  )
  if (!isStoreOwnedBy(store, userId)) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${slugCheck.normalized}' nao encontrada.`
    )
  }

  const env = getBackendEnv()
  const storage = getStorageConfig()
  if (!storage.configured || storage.provider !== "tigris") {
    if (env.NODE_ENV === "production") {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Tigris Storage nao configurado em producao."
      )
    }
    return res.status(200).json({
      mode: "fallback-server",
      provider: "local",
      uploads: [],
    })
  }

  const uploads = await Promise.all(
    files.map((file) =>
      createTigrisPresignedPutUrl({
        storeId: store.id,
        folder: folder || "products",
        entityId: entityId || productId,
        filename: file.filename,
        mimeType: file.mime_type,
        sizeBytes: file.size_bytes,
        visibility: visibility || "public",
      }).then((signed) => ({
        client_id: file.client_id ?? file.filename,
        ...signed,
      }))
    )
  )

  return res.status(200).json({
    mode: "direct",
    provider: "tigris",
    bucketVisibility: storage.visibility,
    proxyMode: storage.proxyMode,
    uploads,
  })
}
