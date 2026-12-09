import { ProductGridSkeleton } from "@modules/products/components/product-skeleton"

export default function CollectionLoading() {
  return (
    <div className="content-container py-8">
      <div className="h-9 w-56 rounded bg-[var(--ms-bg-subtle)] mb-8 motion-safe:animate-pulse" />
      <ProductGridSkeleton count={6} columns={3} />
    </div>
  )
}
