export default function CheckoutLoading() {
  return (
    <div
      className="content-container py-12"
      role="status"
      aria-live="polite"
      aria-label="A carregar checkout"
    >
      <div className="grid grid-cols-1 gap-x-16 gap-y-10 small:grid-cols-[1fr_416px]">
        <div className="flex flex-col gap-y-8">
          <div className="space-y-4 border-b border-ui-border-base pb-8">
            <div className="h-7 w-48 animate-pulse rounded bg-ui-bg-subtle" />
            <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
              <div className="h-11 animate-pulse rounded bg-ui-bg-subtle" />
              <div className="h-11 animate-pulse rounded bg-ui-bg-subtle" />
            </div>
            <div className="h-11 animate-pulse rounded bg-ui-bg-subtle" />
            <div className="grid grid-cols-1 gap-4 small:grid-cols-3">
              <div className="h-11 animate-pulse rounded bg-ui-bg-subtle" />
              <div className="h-11 animate-pulse rounded bg-ui-bg-subtle" />
              <div className="h-11 animate-pulse rounded bg-ui-bg-subtle" />
            </div>
          </div>
          <div className="space-y-4 border-b border-ui-border-base pb-8">
            <div className="h-7 w-40 animate-pulse rounded bg-ui-bg-subtle" />
            <div className="h-14 animate-pulse rounded bg-ui-bg-subtle" />
          </div>
          <div className="space-y-4">
            <div className="h-7 w-44 animate-pulse rounded bg-ui-bg-subtle" />
            <div className="h-14 animate-pulse rounded bg-ui-bg-subtle" />
          </div>
        </div>

        <aside className="h-fit space-y-5 rounded-md border border-ui-border-base bg-ui-bg-subtle/40 p-6">
          <div className="h-6 w-36 animate-pulse rounded bg-ui-bg-subtle" />
          <div className="space-y-3">
            <div className="h-16 animate-pulse rounded bg-ui-bg-subtle" />
            <div className="h-16 animate-pulse rounded bg-ui-bg-subtle" />
          </div>
          <div className="space-y-2 border-t border-ui-border-base pt-4">
            <div className="h-4 w-full animate-pulse rounded bg-ui-bg-subtle" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-ui-bg-subtle" />
            <div className="h-6 w-full animate-pulse rounded bg-ui-bg-subtle" />
          </div>
        </aside>
      </div>
    </div>
  )
}
