function Bar({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse rounded-md bg-[var(--bg-subtle-hover)] ${className}`}
    />
  )
}

export function SidebarAppsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-0.5">
      {[0, 1].map((index) => (
        <div key={index} className="flex items-center gap-2 px-2 py-1.5">
          <span className="h-4 w-4 shrink-0 animate-pulse rounded bg-[var(--myshop-shell-hover)]" />
          <span
            className={`h-3 animate-pulse rounded-md bg-[var(--myshop-shell-hover)] ${
              index === 0 ? "w-16" : "w-24"
            }`}
          />
        </div>
      ))}
    </div>
  )
}

/** Espelho do painel Aplicativos/MCP enquanto os dados do servidor carregam. */
export function AppsViewSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="A carregar aplicativos e MCP"
      className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-full max-w-[420px] space-y-2.5">
          <Bar className="h-6 w-44" />
          <Bar className="h-3 w-full" />
          <Bar className="h-3 w-4/5" />
        </div>
        <span
          aria-hidden="true"
          className="h-10 w-40 animate-pulse rounded-full bg-[var(--bg-subtle-hover)]"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="space-y-3">
          <Bar className="h-3.5 w-36" />
          <div className="divide-y divide-[var(--border-base)] overflow-hidden rounded-[20px] border border-[var(--border-base)] bg-[var(--bg-base)]">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-center gap-3 px-4 py-3">
                <span className="h-9 w-9 shrink-0 animate-pulse rounded-[10px] bg-[var(--bg-subtle-hover)]" />
                <div className="flex-1 space-y-2">
                  <Bar className="h-3 w-28" />
                  <Bar className="h-2.5 w-40 max-w-[60%]" />
                </div>
                <span className="h-8 w-20 shrink-0 animate-pulse rounded-full bg-[var(--bg-subtle-hover)]" />
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-[var(--border-base)] bg-[var(--bg-base)] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Bar className="h-3.5 w-28" />
                <Bar className="h-3 w-20" />
              </div>
              <span className="h-8 w-8 animate-pulse rounded-full bg-[var(--bg-subtle-hover)]" />
            </div>
            <Bar className="mt-4 h-3 w-24" />
            <span className="mt-1.5 block h-10 w-full animate-pulse rounded-[12px] bg-[var(--bg-subtle-hover)]" />
            <Bar className="mt-3 h-3 w-40" />
          </div>
          <div className="rounded-[20px] border border-[var(--border-base)] bg-[var(--bg-base)] p-4 sm:p-5">
            <Bar className="h-3.5 w-28" />
            <Bar className="mt-2 h-3 w-44" />
            <div className="mt-3 space-y-3 border-t border-[var(--border-base)] pt-3">
              {[0, 1].map((index) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="flex-1 space-y-1.5">
                    <Bar className="h-3 w-24" />
                    <Bar className="h-2.5 w-16" />
                  </div>
                  <span className="h-5 w-9 shrink-0 animate-pulse rounded-full bg-[var(--bg-subtle-hover)]" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <span className="sr-only">A carregar aplicativos e servidor MCP…</span>
    </div>
  )
}
