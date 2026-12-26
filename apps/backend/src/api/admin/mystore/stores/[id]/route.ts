import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  invalidateStoreCaches,
  pushNameToMedusaStore,
  syncThemeBrandName,
} from "../../../../../lib/store-sync"
import {
  findDuplicateStoreName,
  normalizeStoreNameDisplay,
  validateStoreSlug,
} from "../../../../../lib/tenant-slug"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import { repairStoreSalesChannel } from "../../../../../lib/store-channel-repair"
import deleteMyshopStoreWorkflow from "../../../../../workflows/delete-myshop-store"
import updateMyshopStoreWorkflow from "../../../../../workflows/update-myshop-store"
import type {
  UpdateMyshopStoreInput,
} from "../../../../../workflows/update-myshop-store"
import { UpdateStoreSchema } from "../../middlewares"

const DETAIL_PUBLICATION_FIELDS = [
  "id",
  "store_id",
  "installation_id",
  "publication_number",
  "theme_id",
  "theme_version",
  "published_by",
  "published_at",
]

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const storeId = req.params.id

  const store = await myshopService
    .retrieveMyshopStore(storeId)
    .catch(() => null)

  if (!store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${storeId}' nao encontrada`
    )
  }

  const [installations, publications, domains] = await Promise.all([
    myshopService.listThemeInstallations({ store_id: store.id }, { take: 1 }),
    myshopService.listThemePublications(
      { store_id: store.id },
      {
        select: DETAIL_PUBLICATION_FIELDS,
        order: { publication_number: "DESC" },
        take: 10,
      }
    ),
    myshopService.listStoreDomains({ store_id: store.id }),
  ])

  return res.status(200).json({
    store: {
      ...store,
      installation: installations[0] ?? null,
      publications,
      domains,
    },
  })
}

export async function PATCH(
  req: AuthenticatedMedusaRequest<UpdateStoreSchema>,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const storeId = req.params.id
  const body = req.validatedBody

  const existing = await myshopService
    .retrieveMyshopStore(storeId)
    .catch(() => null)

  if (!existing) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${storeId}' nao encontrada`
    )
  }

  const patch: Omit<UpdateMyshopStoreInput, "store_id"> = {}

  if (body.name !== undefined) {
    const cleanedName = normalizeStoreNameDisplay(body.name)
    if (cleanedName !== existing.name) {
      const allStores = await myshopService.listMyshopStores(
        {},
        { select: ["id", "name"], take: 1000 }
      )
      const duplicate = findDuplicateStoreName(
        cleanedName,
        allStores,
        existing.id
      )
      if (duplicate) {
        throw new MedusaError(
          MedusaError.Types.DUPLICATE_ERROR,
          `O nome de loja '${cleanedName}' ja esta em uso por '${duplicate.name}'. Escolha outro nome para continuar.`
        )
      }
      patch.name = cleanedName
    }
  }

  if (body.slug && body.slug !== existing.slug) {
    const slugCheck = validateStoreSlug(body.slug, { strictLowercase: true })
    if (!slugCheck.valid) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, slugCheck.reason)
    }

    const collisions = await myshopService.listMyshopStores({
      slug: slugCheck.normalized,
    })
    if (collisions.some((s) => s.id !== existing.id)) {
      throw new MedusaError(
        MedusaError.Types.DUPLICATE_ERROR,
        `Ja existe uma loja com o slug '${slugCheck.normalized}'`
      )
    }
    patch.slug = slugCheck.normalized
  }

  if (
    body.primary_domain &&
    body.primary_domain.toLowerCase() !== existing.primary_domain
  ) {
    const nextDomain = body.primary_domain.toLowerCase()
    const domainCollisions = await myshopService.listMyshopStores({
      primary_domain: nextDomain,
    })
    if (domainCollisions.some((s) => s.id !== existing.id)) {
      throw new MedusaError(
        MedusaError.Types.DUPLICATE_ERROR,
        `O dominio '${nextDomain}' ja esta em uso por outra loja.`
      )
    }
    patch.primary_domain = nextDomain
  }

  if (
    body.default_country_code &&
    body.default_country_code !== existing.default_country_code
  ) {
    patch.default_country_code = body.default_country_code
  }

  const updated =
    Object.keys(patch).length > 0
      ? (
          await updateMyshopStoreWorkflow(req.scope).run({
            input: { store_id: existing.id, ...patch },
          })
        ).result.store
      : existing

  if (typeof patch.name === "string") {
    await syncThemeBrandName(myshopService, existing.id, patch.name)
    if (existing.medusa_store_id) {
      await pushNameToMedusaStore(
        req.scope,
        existing.medusa_store_id,
        patch.name
      )
    }
  }

  if (typeof patch.name === "string" || typeof patch.slug === "string") {
    // Keep the store's sales channel named after its current name/slug so the
    // storefront keeps recognising it as this store's own channel.
    try {
      await repairStoreSalesChannel(req.scope, existing.id)
    } catch {
      // The storefront resolver retries the repair on its next lookup.
    }
  }

  await invalidateStoreCaches(existing.id)

  return res.status(200).json({ store: updated })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { result } = await deleteMyshopStoreWorkflow(req.scope).run({
    input: { store_id: req.params.id },
  })

  return res.status(200).json(result)
}
