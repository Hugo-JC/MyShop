import { createPortal } from "react-dom"
import { useQuery } from "@tanstack/react-query"
import { ChevronRight, Plus } from "../../components/icons"
import { sdk } from "../../lib/client"
import {
  initialsFromName,
  navigateAdmin,
  setActiveStoreId,
} from "../../lib/active-store"
import { STOREFRONT_BASE_URL } from "../../lib/design-tokens"
import type { AdminMystoreStore } from "../../lib/design-tokens"
import {
  loadSandboxData,
  markSandboxFallbackActive,
} from "../../lib/sandbox-store"
import { ADMIN_LOGO_URL } from "../../shell/sidebar-brand"

type MeResponse = {
  user?: {
    first_name?: string | null
    last_name?: string | null
    email?: string
  }
}

function welcomeName(me: MeResponse | null | undefined): string {
  const first = me?.user?.first_name?.trim()
  if (first) return first
  const email = me?.user?.email?.split("@")[0]?.trim()
  if (!email) return ""
  return email
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ")
}

const StoreChooserPage = () => {
  const storesQuery = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: async () => {
      try {
        const res = await sdk.client.fetch<{ stores: AdminMystoreStore[] }>(
          "/admin/mystore/stores"
        )
        markSandboxFallbackActive(false)
        return res
      } catch {
        const db = loadSandboxData()
        markSandboxFallbackActive(true)
        return { stores: db.stores }
      }
    },
  })

  const meQuery = useQuery({
    queryKey: ["myshop-store-chooser-me"],
    queryFn: async () => {
      try {
        return await sdk.client.fetch<MeResponse>("/admin/users/me")
      } catch {
        return null
      }
    },
  })

  const stores = storesQuery.data?.stores ?? []
  const name = welcomeName(meQuery.data)

  const openStore = (store: AdminMystoreStore) => {
    setActiveStoreId(store.id)
    navigateAdmin("/app/myshop-hub")
  }

  return createPortal(
    <div className="myshop-onboarding" role="dialog" aria-modal="true" aria-label="Escolher loja">
      <header className="myshop-onboarding__top">
        <a
          className="myshop-onboarding__brand"
          href={STOREFRONT_BASE_URL}
          aria-label="MyShop"
        >
          <img src={ADMIN_LOGO_URL} alt="" width={34} height={34} />
          <span>MyShop</span>
        </a>
      </header>

      <main className="myshop-onboarding__main">
        <h1 className="myshop-onboarding__title">
          {name
            ? `Damos\u2011lhe as boas\u2011vindas novamente, ${name}`
            : "Damos\u2011lhe as boas\u2011vindas novamente"}
        </h1>
        <p className="myshop-onboarding__subtitle">Escolha uma loja ou crie uma nova</p>

        <div className="myshop-store-picker">
          <button
            type="button"
            className="myshop-store-picker__row myshop-store-picker__row--create"
            onClick={() => navigateAdmin("/app/settings/stores?create=1")}
          >
            <span className="myshop-store-picker__plus" aria-hidden="true">
              <Plus width={18} height={18} />
            </span>
            <span className="myshop-store-picker__text">
              <span className="myshop-store-picker__name">Criar uma nova loja</span>
              <span className="myshop-store-picker__meta">
                14 dias grátis, depois 2.500 Kz/mês
              </span>
            </span>
          </button>

          <div className="myshop-store-picker__divider" role="separator" />

          {storesQuery.isLoading ? (
            <>
              <div className="myshop-store-picker__row myshop-store-picker__row--loading" aria-hidden="true">
                <span className="myshop-store-picker__avatar myshop-skeleton" />
                <span className="myshop-store-picker__text">
                  <span className="myshop-skeleton myshop-skeleton--line" />
                  <span className="myshop-skeleton myshop-skeleton--line myshop-skeleton--short" />
                </span>
              </div>
            </>
          ) : stores.length ? (
            stores.map((store) => {
              const isActive = store.status === "active"
              return (
                <button
                  key={store.id}
                  type="button"
                  className="myshop-store-picker__row"
                  onClick={() => openStore(store)}
                >
                  <span className="myshop-store-picker__avatar" aria-hidden="true">
                    {initialsFromName(store.name)}
                  </span>
                  <span className="myshop-store-picker__text">
                    <span className="myshop-store-picker__name">{store.name}</span>
                    <span className="myshop-store-picker__meta">
                      {store.primary_domain?.trim() || `${store.slug}.myshop.ao`}
                    </span>
                  </span>
                  <span
                    className={`myshop-store-picker__badge${isActive ? " is-active" : ""}`}
                  >
                    {isActive ? "Ativo" : "Inativo"}
                  </span>
                  <ChevronRight
                    width={18}
                    height={18}
                    className="myshop-store-picker__chevron"
                    aria-hidden="true"
                  />
                </button>
              )
            })
          ) : (
            <p className="myshop-store-picker__empty">
              Ainda não tens lojas. Cria a primeira para começares a vender.
            </p>
          )}
        </div>
      </main>
    </div>,
    document.body
  )
}

export default StoreChooserPage
