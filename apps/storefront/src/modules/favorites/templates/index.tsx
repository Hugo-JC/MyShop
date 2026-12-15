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
import { ArrowRight, Heart } from "@medusajs/icons"
import { ProductCard } from "@modules/common/components/ui"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"

export default function FavoritesTemplate({
  region,
  salesChannelId,
}: {
  region: HttpTypes.StoreRegion
  salesChannelId: string | null
}) {
  const { favoriteIds, hydrated } = useWishlistIds()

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
          <span className="text-xs text-[var(--ms-fg-muted)] tabular-nums">
            {favoriteIds.length}{" "}
            {favoriteIds.length === 1 ? "item guardado" : "itens guardados"}
          </span>
          <LocalizedClientLink
            href="/mystore"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ms-accent)] hover:underline"
          >
            <span>Explorar catalogo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </LocalizedClientLink>
        </div>
      </div>

      {!hydrated || (favoriteIds.length > 0 && isLoading) ? (
        <ProductGridSkeleton count={Math.min(Math.max(favoriteIds.length, 3), 6)} columns={3} />
      ) : favoriteIds.length === 0 || products.length === 0 ? (
        <div
          data-testid="favorites-empty-state"
          className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] py-16 px-6 flex flex-col items-center text-center gap-4 max-w-lg mx-auto"
        >
          <div className="h-12 w-12 rounded-full bg-[var(--ms-bg-subtle)] flex items-center justify-center text-[var(--ms-fg-muted)]">
            <Heart className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-1.5">
            <h2 className="text-lg font-semibold text-[var(--ms-fg-primary)]">
              Ainda nao tem produtos favoritos
            </h2>
            <p className="text-sm text-[var(--ms-fg-muted)] leading-relaxed">
              Clique no icone de coracao em qualquer peca da MyStore para a
              guardar aqui e comparar antes de finalizar a compra.
            </p>
          </div>
          <LocalizedClientLink
            href="/mystore"
            className="mt-2 inline-flex items-center gap-2 rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] px-5 py-2.5 text-sm font-semibold transition-colors"
          >
            <span>Explorar MyStore</span>
            <ArrowRight className="w-4 h-4" />
          </LocalizedClientLink>
        </div>
      ) : (
        <ul
          className="grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-6"
          data-testid="favorites-list"
        >
          <AnimatePresence mode="popLayout">
            {products.map((product) => {
              const { cheapestPrice } = getProductPrice({ product })
              const quickVariant =
                product.variants?.find((v) => isVariantInStock(v)) ||
                product.variants?.[0]
              const thumb = product.thumbnail || product.images?.[0]?.url

              return (
                <motion.li
                  key={product.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.2 }}
                  className="group block h-full"
                >
                  <article className="h-full">
                    <ProductCard>
                      <div className="relative">
                        <LocalizedClientLink
                          href={`/products/${product.handle}`}
                          className="relative z-0 block aspect-[4/5] w-full overflow-hidden rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)] group-hover:bg-[#ECECEE] transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        >
                          {thumb ? (
                            <SmartImage
                              src={thumb}
                              alt={product.title}
                              fill
                              sizes="(max-width: 768px) 90vw, 33vw"
                              className="object-contain p-4 sm:p-5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform group-hover:scale-[1.06]"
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
        </ul>
      )}
    </div>
  )
}
