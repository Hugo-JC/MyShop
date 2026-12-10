import { ProductGridSkeleton } from "@modules/products/components/product-skeleton"

export default function FavoritesLoading() {
  return (
    <div className="content-container py-10 small:py-14">
      <div className="h-9 w-56 rounded bg-[var(--ms-bg-subtle)] mb-8 motion-safe:animate-pulse" />
      <ProductGridSkeleton count={3} columns={3} />
    </div>
  )
}
