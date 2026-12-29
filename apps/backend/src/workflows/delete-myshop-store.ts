import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { deleteSalesChannelsWorkflow } from "@medusajs/medusa/core-flows"
import {
  customerIdsOfStores,
  groupIdsOfStore,
  storesOfCustomers,
} from "../lib/admin-tenant-entities"
import { removeDomainFromEdgeKv } from "../lib/cloudflare-saas"
import { isDedicatedSalesChannelForStore } from "../lib/store-cleanup"
import { invalidateStoreCaches } from "../lib/store-sync"
import { deleteStorePrefixFromTigris } from "../lib/tigris-storage"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"
import { WISHLIST_MODULE } from "../modules/wishlist"
import WishlistModuleService from "../modules/wishlist/service"

export type DeleteMyshopStoreInput = {
  store_id: string
}

type DeletedStoreSnapshot = {
  store: Record<string, unknown>
  domains: Record<string, unknown>[]
  installation: Record<string, unknown> | null
  publications: Record<string, unknown>[]
}

export const deleteMyshopStoreStep = createStep(
  "delete-myshop-store",
  async (input: DeleteMyshopStoreInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const store = await myshopService
      .retrieveMyshopStore(input.store_id)
      .catch(() => null)

    if (!store) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Loja '${input.store_id}' nao encontrada`
      )
    }

    const [domains, installations, publications] = await Promise.all([
      myshopService.listStoreDomains({ store_id: store.id }),
      myshopService.listThemeInstallations({ store_id: store.id }),
      myshopService.listThemePublications({ store_id: store.id }),
    ])

    const salesChannelId = store.sales_channel_id ?? null
    let dedicatedSalesChannelId: string | null = null
    if (salesChannelId) {
      try {
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const { data } = await query.graph({
          entity: "sales_channel",
          fields: ["id", "name", "description"],
          filters: { id: salesChannelId },
        })
        const channel = (data?.[0] ?? null) as {
          id: string
          name?: string | null
          description?: string | null
        } | null
        if (isDedicatedSalesChannelForStore(channel, store)) {
          dedicatedSalesChannelId = channel?.id ?? null
        }
      } catch {
        // Canal inacessivel: seguir apenas com a desvinculacao
      }
    }

    try {
      const wishlistService =
        container.resolve<WishlistModuleService>(WISHLIST_MODULE)
      const wishlists = await wishlistService.listWishlists({
        store_id: store.id,
      })
      if (wishlists.length > 0) {
        const wishlistIds = wishlists.map((wishlist) => wishlist.id)
        const items = await wishlistService.listWishlistItems({
          wishlist_id: wishlistIds,
        })
        if (items.length > 0) {
          await wishlistService.deleteWishlistItems(
            items.map((item) => item.id)
          )
        }
        await wishlistService.deleteWishlists(wishlistIds)
      }
    } catch {
      // Modulo de wishlist pode nao estar carregado neste contexto
    }

    const link = container.resolve(ContainerRegistrationKeys.LINK)
    if (salesChannelId) {
      try {
        await link.dismiss({
          [MYSHOP_MODULE]: { myshop_store_id: store.id },
          [Modules.SALES_CHANNEL]: { sales_channel_id: salesChannelId },
        })
      } catch {
        // Link ja inexistente
      }
    }
    if (store.medusa_store_id) {
      try {
        await link.dismiss({
          [MYSHOP_MODULE]: { myshop_store_id: store.id },
          [Modules.STORE]: { store_id: store.medusa_store_id },
        })
      } catch {
        // Link ja inexistente
      }
    }

    if (publications.length > 0) {
      await myshopService.deleteThemePublications(
        publications.map((publication) => publication.id)
      )
    }
    if (installations.length > 0) {
      await myshopService.deleteThemeInstallations(
        installations.map((installation) => installation.id)
      )
    }
    if (domains.length > 0) {
      await myshopService.deleteStoreDomains(domains.map((domain) => domain.id))
    }
    await myshopService.deleteMyshopStores(store.id)

    if (dedicatedSalesChannelId) {
      try {
        await deleteSalesChannelsWorkflow(container).run({
          input: { ids: [dedicatedSalesChannelId] },
        })
      } catch {
        // Canal partilhado ou ja removido: nao bloquear a eliminacao
      }
    }

    if (domains.length > 0) {
      await Promise.allSettled(
        domains
          .filter((domain) => domain.hostname)
          .map((domain) => removeDomainFromEdgeKv(domain.hostname))
      )
    }

    try {
      await deleteStorePrefixFromTigris({ storeId: store.id })
    } catch {
      // Storage cleanup is best-effort so deletion still finishes if Tigris is unreachable
    }

    // Clear stale active store pointer from the owner user metadata
    const ownerUserId = (store as { owner_user_id?: string | null }).owner_user_id
    if (ownerUserId) {
      try {
        const userService = container.resolve(Modules.USER)
        const owner = await userService.retrieveUser(ownerUserId).catch(() => null)
        const metadata = (owner?.metadata ?? {}) as Record<string, unknown>
        if (owner && metadata.myshop_active_store_id === store.id) {
          const nextMetadata = { ...metadata }
          delete nextMetadata.myshop_active_store_id
          await userService.updateUsers({
            id: owner.id,
            metadata: nextMetadata,
          })
        }
      } catch {
        // Non-fatal metadata cleanup
      }
    }

    try {
      await invalidateStoreCaches(store.id, store.slug, "store.deleted")
    } catch {
      // Falha de cache/revalidacao nao reverte a eliminacao
    }

    const snapshot: DeletedStoreSnapshot = {
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        status: store.status,
        primary_domain: store.primary_domain,
        medusa_store_id: store.medusa_store_id ?? null,
        sales_channel_id: store.sales_channel_id ?? null,
        default_country_code: store.default_country_code,
      },
      domains: domains.map((domain) => ({
        id: domain.id,
        store_id: domain.store_id,
        hostname: domain.hostname,
        is_primary: domain.is_primary,
        verification_status: domain.verification_status,
      })),
      installation: installations[0]
        ? {
            id: installations[0].id,
            store_id: installations[0].store_id,
            theme_id: installations[0].theme_id,
            theme_version: installations[0].theme_version,
            status: installations[0].status,
            schema_version: installations[0].schema_version,
            published_revision: installations[0].published_revision,
            settings_json: installations[0].settings_json,
            draft_settings_json: installations[0].draft_settings_json,
            sections_json: installations[0].sections_json,
            draft_sections_json: installations[0].draft_sections_json,
            validation_report: installations[0].validation_report ?? null,
          }
        : null,
      publications: publications.map((publication) => ({
        id: publication.id,
        store_id: publication.store_id,
        installation_id: publication.installation_id,
        publication_number: publication.publication_number,
        theme_id: publication.theme_id,
        theme_version: publication.theme_version,
        settings_snapshot: publication.settings_snapshot,
        sections_snapshot: publication.sections_snapshot,
        validation_report: publication.validation_report,
        published_by: publication.published_by,
        published_at: publication.published_at,
      })),
    }

    return new StepResponse(
      {
        deleted: true,
        store_id: store.id,
        name: store.name,
        slug: store.slug,
        freed: {
          name: store.name,
          slug: store.slug,
          primary_domain: store.primary_domain,
        },
      },
      snapshot
    )
  },
  async (snapshot, { container }) => {
    if (!snapshot) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    try {
      await myshopService.createMyshopStores(
        snapshot.store as unknown as Parameters<
          MyshopModuleService["createMyshopStores"]
        >[0]
      )
      if (snapshot.domains.length > 0) {
        await myshopService.createStoreDomains(
          snapshot.domains as unknown as Parameters<
            MyshopModuleService["createStoreDomains"]
          >[0]
        )
      }
      if (snapshot.installation) {
        await myshopService.createThemeInstallations(
          snapshot.installation as unknown as Parameters<
            MyshopModuleService["createThemeInstallations"]
          >[0]
        )
      }
      if (snapshot.publications.length > 0) {
        await myshopService.createThemePublications(
          snapshot.publications as unknown as Parameters<
            MyshopModuleService["createThemePublications"]
          >[0]
        )
      }
      await invalidateStoreCaches(
        String(snapshot.store.id),
        String(snapshot.store.slug),
        "store.restored"
      )
    } catch {
      // Reversao best-effort
    }
  }
)

type StoreCustomerData = { customer_ids: string[]; customer_group_ids: string[] }

/** Customers that only belong to this store, and the store's customer groups. */
export const collectStoreCustomersStep = createStep(
  "collect-store-customers",
  async (input: DeleteMyshopStoreInput, { container }) => {
    // A failure here stops the deletion before anything is removed.
    const customerIds = await customerIdsOfStores(container, [input.store_id])
    const stores = await storesOfCustomers(container, customerIds)
    const exclusive = customerIds.filter((id) =>
      (stores.get(id) ?? []).every((storeId) => storeId === input.store_id)
    )
    const groups = await groupIdsOfStore(container, input.store_id)
    return new StepResponse<StoreCustomerData>({
      customer_ids: exclusive,
      customer_group_ids: groups,
    })
  }
)

/**
 * Deletes the store's own customers and groups once the store is gone.
 * Customers who also buy in another store are kept for that store.
 */
export const deleteStoreCustomersStep = createStep(
  "delete-store-customers",
  async (input: StoreCustomerData, { container }) => {
    const customerService = container.resolve(Modules.CUSTOMER)
    if (input.customer_group_ids.length) {
      await customerService.deleteCustomerGroups(input.customer_group_ids)
    }
    if (input.customer_ids.length) {
      await customerService.deleteCustomers(input.customer_ids)
    }
    return new StepResponse({
      deleted_customers: input.customer_ids.length,
      deleted_customer_groups: input.customer_group_ids.length,
    })
  }
)

export const deleteMyshopStoreWorkflow = createWorkflow(
  "delete-myshop-store",
  function (input: DeleteMyshopStoreInput) {
    const customers = collectStoreCustomersStep(input)
    const result = deleteMyshopStoreStep(input)
    deleteStoreCustomersStep(customers)
    return new WorkflowResponse(result)
  }
)

export default deleteMyshopStoreWorkflow
