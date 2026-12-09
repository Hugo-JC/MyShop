export function ProductCardSkeleton({ wide = false }: { wide?: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-testid="product-card-skeleton"
      className="h-full flex flex-col justify-between rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)]/80 bg-[var(--ms-bg-surface)] p-4 sm:p-5 motion-safe:animate-pulse"
    >
      <div
        className={`relative w-full rounded-[calc(var(--ms-radius)-2px)] bg-[var(--ms-bg-subtle)] ${
          wide ? "aspect-[16/9]" : "aspect-[4/3]"
        }`}
      >
        <div className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-[var(--ms-border-subtle)]/70" />
      </div>

      <div className="flex items-end justify-between gap-3 mt-4">
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div className="h-2.5 w-16 rounded bg-[var(--ms-bg-subtle)]" />
          <div className="h-4 w-3/4 rounded bg-[var(--ms-border-subtle)]/70" />
          <div className="h-3.5 w-14 rounded bg-[var(--ms-bg-subtle)]" />
        </div>
        <div className="h-9 w-9 shrink-0 rounded-full bg-[var(--ms-bg-subtle)]" />
      </div>
    </div>
  )
}

export function ProductGridSkeleton({
  count = 6,
  columns = 3,
}: {
  count?: number
  columns?: 2 | 3 | 4
}) {
  const gridClass =
    columns === 4
      ? "grid grid-cols-2 small:grid-cols-3 medium:grid-cols-4 gap-5"
      : columns === 2
        ? "grid grid-cols-1 sm:grid-cols-2 gap-6"
        : "grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-6"

  return (
    <div className={gridClass} data-testid="product-grid-skeleton">
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  )
}

export function ProductRailSkeleton({
  layout = "grid-3",
}: {
  layout?: "grid-3" | "grid-2" | "spotlight"
}) {
  if (layout === "spotlight") {
    return (
      <div className="flex flex-col motion-safe:animate-pulse">
        <div className="flex items-center justify-between mb-4 gap-4">
          <div className="h-6 w-36 rounded bg-[var(--ms-border-subtle)]/70" />
          <div className="h-7 w-20 rounded-full bg-[var(--ms-bg-subtle)]" />
        </div>
        <ProductCardSkeleton wide />
      </div>
    )
  }

  return (
    <div className="content-container py-5 small:py-7">
      <div className="flex items-center justify-between mb-4 gap-4 motion-safe:animate-pulse">
        <div className="h-6 w-40 rounded bg-[var(--ms-border-subtle)]/70" />
        <div className="h-7 w-20 rounded-full bg-[var(--ms-bg-subtle)]" />
      </div>
      <ProductGridSkeleton
        count={layout === "grid-2" ? 2 : 3}
        columns={layout === "grid-2" ? 2 : 3}
      />
    </div>
  )
}

export function StorefrontHomeSkeleton() {
  return (
    <div className="w-full" aria-busy="true" aria-label="Carregando loja">
      <div className="w-full min-h-[480px] sm:min-h-[560px] bg-zinc-900 motion-safe:animate-pulse" />
      <section className="py-10 small:py-12">
        <div className="content-container mb-4">
          <div className="h-8 w-56 rounded bg-[var(--ms-bg-subtle)] motion-safe:animate-pulse" />
        </div>
        <ProductRailSkeleton layout="grid-3" />
        <div className="content-container py-5 small:py-7 grid grid-cols-1 small:grid-cols-2 gap-6">
          <ProductRailSkeleton layout="spotlight" />
          <ProductRailSkeleton layout="spotlight" />
        </div>
      </section>
    </div>
  )
}

export function ProductDetailSkeleton() {
  return (
    <div
      className="content-container flex flex-col small:flex-row small:items-start gap-8 py-8 small:py-12 motion-safe:animate-pulse"
      aria-busy="true"
      aria-label="Carregando produto"
    >
      <div className="flex flex-col small:max-w-[290px] w-full gap-y-4">
        <div className="h-3 w-24 rounded bg-[var(--ms-bg-subtle)]" />
        <div className="h-8 w-4/5 rounded bg-[var(--ms-border-subtle)]/70" />
        <div className="h-20 w-full rounded bg-[var(--ms-bg-subtle)]" />
      </div>
      <div className="flex-1 w-full max-w-[520px] mx-auto">
        <div className="aspect-[4/4.5] w-full rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)]" />
      </div>
      <div className="flex flex-col small:max-w-[300px] w-full gap-y-4">
        <div className="h-8 w-28 rounded bg-[var(--ms-border-subtle)]/70" />
        <div className="h-10 w-full rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)]" />
        <div className="h-12 w-full rounded-[var(--ms-radius)] bg-zinc-900/15" />
      </div>
    </div>
  )
}
