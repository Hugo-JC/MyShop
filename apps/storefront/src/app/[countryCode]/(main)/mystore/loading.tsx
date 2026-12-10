import { ProductGridSkeleton } from "@modules/products/components/product-skeleton"

export default function MyStoreLoading() {
  return (
    <div className="content-container py-8 flex flex-col small:flex-row gap-8">
      <div className="w-full small:w-[240px] shrink-0 flex flex-col gap-6 motion-safe:animate-pulse">
        <div className="h-10 rounded bg-[var(--ms-bg-subtle)]" />
        <div className="h-28 rounded bg-[var(--ms-bg-subtle)]" />
        <div className="h-28 rounded bg-[var(--ms-bg-subtle)]" />
      </div>
      <div className="flex-1">
        <div className="h-8 w-44 rounded bg-[var(--ms-bg-subtle)] mb-8 motion-safe:animate-pulse" />
        <ProductGridSkeleton count={8} columns={4} />
      </div>
    </div>
  )
}
