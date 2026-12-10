"use client"

import { sdk } from "@lib/config"
import { getProductPrice } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SmartImage from "@modules/common/components/smart-image"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import {
  FAVORITES_UPDATED_EVENT,
  readFavoriteIds,
} from "@modules/layout/components/wishlist-nav-link"
import FavoriteButton from "@modules/products/components/favorite-button"
import { ProductGridSkeleton } from "@modules/products/components/product-skeleton"
import QuickCartButton from "@modules/products/components/quick-cart-button"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, Heart } from "lucide-react"
import { useEffect, useState } from "react"

export default function FavoritesTemplate({
  region,
}: {
  region: HttpTypes.StoreRegion
}) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const sync = () => {
      setFavoriteIds(readFavoriteIds())
      setHydrated(true)
    }
    sync()
    window.addEventListener(FAVORITES_UPDATED_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(FAVORITES_UPDATED_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["favorites", region.id, favoriteIds],
    enabled: hydrated && favoriteIds.length > 0,
    queryFn: async () => {
      const { products: fetched } = await sdk.store.product.list({
        id: favoriteIds,
        region_id: region.id,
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
            <Heart className="w-5 h-5" strokeWidth={1.75} />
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
                  <article className="h-full flex flex-col justify-between rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)]/85 bg-[var(--ms-bg-surface)] p-4 sm:p-5 shadow-[0_1px_2px_rgba(9,9,11,0.03)] transition-all duration-200 ease-out group-hover:-translate-y-0.5 group-hover:border-[var(--ms-fg-primary)]/45 group-hover:shadow-[0_12px_28px_rgba(9,9,11,0.08)]">
                    <div className="relative">
                      <LocalizedClientLink
                        href={`/products/${product.handle}`}
                        className="relative z-0 block aspect-[4/3] w-full overflow-hidden rounded-[calc(var(--ms-radius)-2px)] bg-[var(--ms-bg-subtle)]"
                      >
                        {thumb ? (
                          <SmartImage
                            src={thumb}
                            alt={product.title}
                            fill
                            sizes="(max-width: 768px) 90vw, 33vw"
                            className="object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--ms-fg-muted)]">
                            <PlaceholderImage size={24} />
                          </div>
                        )}
                      </LocalizedClientLink>
                      <div className="absolute top-2 right-2 z-30" data-no-progress>
                        <FavoriteButton
                          productId={product.id}
                          productTitle={product.title}
                        />
                      </div>
                    </div>

                    <div className="flex items-end gap-3 mt-4 justify-between">
                      <div className="min-w-0 flex flex-col">
                        <span className="block text-[11px] font-medium uppercase tracking-wider text-[var(--ms-fg-muted)] leading-tight truncate">
                          {product.categories?.[0]?.name ||
                            product.collection?.title ||
                            "MyStore"}
                        </span>
                        <LocalizedClientLink
                          href={`/products/${product.handle}`}
                          className="text-[15px] font-semibold text-[var(--ms-fg-primary)] leading-snug truncate mt-0.5"
                        >
                          {product.title}
                        </LocalizedClientLink>
                        {cheapestPrice && (
                          <span className="text-sm font-semibold text-[var(--ms-fg-primary)] mt-0.5 tabular-nums">
                            {cheapestPrice.calculated_price}
                          </span>
                        )}
                      </div>

                      <QuickCartButton
                        variantId={quickVariant?.id}
                        productTitle={product.title}
                      />
                    </div>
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
