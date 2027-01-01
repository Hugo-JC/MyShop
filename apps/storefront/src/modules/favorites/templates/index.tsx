"use client"

import { sdk } from "@lib/config"
import { getProductPrice } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SmartImage from "@modules/common/components/smart-image"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import { useWishlistIds } from "@lib/data/wishlist-client"
import FavoriteButton from "@modules/products/components/favorite-button"
import { ProductGridSkeleton } from "@modules/products/components/product-skeleton"
import QuickCartButton from "@modules/products/components/quick-cart-button"
import { CART_EASE_OUT } from "@lib/util/cart-events"
import { ArrowRight, Heart } from "@medusajs/icons"
import { ProductCard } from "@modules/common/components/ui"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import Link from "next/link"
import { useParams } from "next/navigation"
import { normalizeTenantSlug } from "@lib/tenant"

type GlobalWishlistItem = {
  id: string
  product_id: string
  store_id?: string | null
  store_name?: string | null
  store_slug?: string | null
  product: {
    id: string
    title: string
    handle: string
    thumbnail: string | null
    subtitle: string | null
  } | null
}

type GlobalWishlistResponse = {
  wishlist?: {
    owner_type?: "customer" | "guest" | "none"
    scope?: "store" | "all"
    items?: GlobalWishlistItem[]
  }
}

export default function FavoritesTemplate({
  region,
  salesChannelId,
}: {
  region: HttpTypes.StoreRegion
  salesChannelId: string | null
}) {
  const prefersReducedMotion = useReducedMotion()
  const { favoriteIds, hydrated } = useWishlistIds()
  const params = useParams() as { countryCode?: string }
  const countryCode = params?.countryCode || "ao"

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["favorites", region.id, salesChannelId, favoriteIds],
    enabled: hydrated && Boolean(salesChannelId) && favoriteIds.length > 0,
    queryFn: async () => {
      const { products: fetched } = await sdk.store.product.list({
        id: favoriteIds,
        region_id: region.id,
        sales_channel_id: salesChannelId ?? undefined,
        limit: Math.max(favoriteIds.length, 12),
        fields:
          "*variants.calculated_price,+variants.inventory_quantity,*variants.images,*variants.options",
      })
      return fetched ?? []
    },
  })

  const { data: globalItems = [] } = useQuery({
    queryKey: ["favorites-global"],
    enabled: hydrated,
    queryFn: async () => {
      const res = await fetch("/api/mystore/wishlist?scope=all", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      })
      if (!res.ok) return []
      const data = (await res.json()) as GlobalWishlistResponse
      if (data.wishlist?.owner_type !== "customer") {
        return []
      }
      return Array.isArray(data.wishlist.items) ? data.wishlist.items : []
    },
  })

  const currentProductIds = new Set(products.map((p) => p.id))
  const otherStoreItems = globalItems.filter(
    (item) =>
      item.product &&
      !currentProductIds.has(item.product_id) &&
      !favoriteIds.includes(item.product_id)
  )

  return (
    <div className="content-container py-10 small:py-14 min-h-[60vh]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 border-b border-[var(--ms-border-subtle)] pb-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ms-fg-muted)]">
            Lista pessoal
          </span>
          <h1
            data-testid="favorites-page-title"
            className="text-2xl small:text-3xl font-bold tracking-tight text-[var(--ms-fg-primary)] mt-1"
          >
            Os seus Favoritos
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <motion.span
            key={`fav-count-${favoriteIds.length}`}
            initial={prefersReducedMotion ? false : { opacity: 0.4, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: CART_EASE_OUT }}
            className="text-xs text-[var(--ms-fg-muted)] tabular-nums"
          >
            {favoriteIds.length}{" "}
            {favoriteIds.length === 1 ? "item guardado" : "itens guardados"}
          </motion.span>
          <LocalizedClientLink
            href="/mystore"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ms-accent)] hover:underline"
          >
            <span>Explorar catálogo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </LocalizedClientLink>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {!hydrated || (favoriteIds.length > 0 && isLoading) ? (
          <motion.div
            key="favorites-loading"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16, ease: CART_EASE_OUT }}
          >
            <ProductGridSkeleton
              count={Math.min(Math.max(favoriteIds.length, 3), 6)}
              columns={3}
            />
          </motion.div>
        ) : (favoriteIds.length === 0 || products.length === 0) &&
          otherStoreItems.length === 0 ? (
          <motion.div
            key="favorites-empty"
            initial={
              prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: CART_EASE_OUT }}
            data-testid="favorites-empty-state"
            className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] py-16 px-6 flex flex-col items-center text-center gap-4 max-w-lg mx-auto"
          >
            <div className="h-12 w-12 rounded-full bg-[var(--ms-bg-subtle)] flex items-center justify-center text-[var(--ms-fg-muted)]">
              <Heart className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg font-semibold text-[var(--ms-fg-primary)]">
                Ainda não tem produtos favoritos
              </h2>
              <p className="text-sm text-[var(--ms-fg-muted)] leading-relaxed">
                Clique no ícone de coração em qualquer peça da MyStore para a
                guardar aqui e comparar antes de finalizar a compra.
              </p>
            </div>
            <LocalizedClientLink
              href="/mystore"
              className="mt-2 inline-flex items-center gap-2 rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] px-5 py-2.5 text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.985]"
            >
              <span>Explorar MyStore</span>
              <ArrowRight className="w-4 h-4" />
            </LocalizedClientLink>
          </motion.div>
        ) : (
          <motion.ul
            key="favorites-grid"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16, ease: CART_EASE_OUT }}
            className="grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-6"
            data-testid="favorites-list"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {products.map((product) => {
                const { cheapestPrice } = getProductPrice({ product })
                const quickVariant =
                  product.variants?.find((v) => isVariantInStock(v)) ||
                  product.variants?.[0]
                const thumb = product.thumbnail || product.images?.[0]?.url

                return (
                  <motion.li
                    key={product.id}
                    layout="position"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, scale: 0.96, y: 8 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : {
                            opacity: 0,
                            scale: 0.92,
                            y: 6,
                            transition: { duration: 0.18, ease: "easeIn" },
                          }
                    }
                    transition={{ duration: 0.22, ease: CART_EASE_OUT }}
                    className="group block h-full"
                  >
                  <article className="h-full">
                    <ProductCard>
                      <div className="relative">
                        <LocalizedClientLink
                          href={`/products/${product.handle}`}
                          className="relative z-0 block aspect-[4/5] w-full overflow-hidden rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)] group-hover:bg-[#ECECEE] transition-colors duration-500 ease-smooth"
                        >
                          {thumb ? (
                            <SmartImage
                              src={thumb}
                              alt={product.title}
                              fill
                              sizes="(max-width: 768px) 90vw, 33vw"
                              className="object-contain p-4 sm:p-5 transition-transform duration-500 ease-smooth will-change-transform group-hover:scale-[1.06]"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[var(--ms-fg-muted)]">
                              <PlaceholderImage size={24} />
                            </div>
                          )}
                        </LocalizedClientLink>
                        <div
                          className="absolute top-3 right-3 z-30 isolate pointer-events-auto"
                          data-no-progress
                        >
                          <FavoriteButton
                            productId={product.id}
                            productTitle={product.title}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5 pt-4 px-1.5 pb-1">
                        <div className="min-w-0 flex flex-col">
                          <span className="block text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ms-fg-muted)] leading-tight truncate">
                            {product.categories?.[0]?.name ||
                              product.collection?.title ||
                              "MyStore"}
                          </span>
                          <LocalizedClientLink
                            href={`/products/${product.handle}`}
                            className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-800 group-hover:text-[var(--ms-fg-primary)] leading-snug truncate mt-0.5 transition-colors duration-300"
                          >
                            {product.title}
                          </LocalizedClientLink>
                        </div>

                        <div className="flex items-center justify-between gap-3 min-h-[40px]">
                          {cheapestPrice ? (
                            <span className="text-sm font-medium text-[var(--ms-fg-primary)] tabular-nums">
                              {cheapestPrice.calculated_price}
                            </span>
                          ) : (
                            <span />
                          )}

                          <QuickCartButton
                            variantId={quickVariant?.id}
                            productTitle={product.title}
                          />
                        </div>
                      </div>
                    </ProductCard>
                  </article>
                </motion.li>
              )
            })}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>

      {otherStoreItems.length > 0 && (
        <section
          className="mt-14 pt-8 border-t border-[var(--ms-border-subtle)]"
          data-testid="favorites-other-stores"
        >
          <div className="mb-6">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--ms-fg-primary)]">
              Guardados noutras lojas
            </h2>
            <p className="text-sm text-[var(--ms-fg-muted)] mt-1">
              Favoritos sincronizados com a sua conta em todas as lojas MyShop.
            </p>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-6">
            {otherStoreItems.map((item) => {
              const product = item.product!
              const safeSlug = item.store_slug
                ? normalizeTenantSlug(item.store_slug)
                : null
              const storeLabel = item.store_name || safeSlug || "Outra loja"
              const productHref = safeSlug
                ? `/${safeSlug}/${countryCode}/products/${product.handle}`
                : `/${countryCode}/products/${product.handle}`

              return (
                <li key={item.id} className="group block h-full">
                  <article className="h-full">
                    <ProductCard>
                      <Link
                        href={productHref}
                        className="relative z-0 block aspect-[4/5] w-full overflow-hidden rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)] group-hover:bg-[#ECECEE] transition-colors duration-300"
                      >
                        {product.thumbnail ? (
                          <SmartImage
                            src={product.thumbnail}
                            alt={product.title}
                            fill
                            sizes="(max-width: 768px) 90vw, 33vw"
                            className="object-contain p-4 sm:p-5 transition-transform duration-300 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--ms-fg-muted)]">
                            <PlaceholderImage size={24} />
                          </div>
                        )}
                      </Link>
                      <div className="flex flex-col gap-1 pt-4 px-1.5 pb-1">
                        <span className="text-[11px] text-[var(--ms-fg-muted)] truncate">
                          <span className="font-semibold text-[var(--ms-fg-primary)]">
                            {storeLabel}
                          </span>
                          {safeSlug ? ` · @${safeSlug}` : ""}
                        </span>
                        <Link
                          href={productHref}
                          className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-800 group-hover:text-[var(--ms-fg-primary)] leading-snug truncate"
                        >
                          {product.title}
                        </Link>
                        <Link
                          href={productHref}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ms-accent)] hover:underline mt-1"
                        >
                          <span>Ver na loja</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </ProductCard>
                  </article>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
