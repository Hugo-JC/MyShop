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
    <div aria-hidden="true" className="space-y-1">
      {[0, 1].map((index) => (
        <div key={index} className="flex items-center gap-2.5 px-3 py-2">
          <span className="h-6 w-6 shrink-0 animate-pulse rounded-lg bg-[var(--myshop-shell-hover)]" />
          <span
            className={`h-3 animate-pulse rounded-md bg-[var(--myshop-shell-hover)] ${
              index === 0 ? "w-20" : "w-14"
            }`}
          />
        </div>
      ))}
    </div>
  )
}

/** Espelho do painel Apps/MCP enquanto os dados do servidor carregam. */
export function AppsViewSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="A carregar aplicativos e MCP"
      className="mx-auto flex w-full max-w-[1180px] flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="w-full max-w-[420px] space-y-3">
          <Bar className="h-2.5 w-28" />
          <Bar className="h-7 w-full" />
          <Bar className="h-3 w-4/5" />
        </div>
        <span
          aria-hidden="true"
          className="h-10 w-36 animate-pulse rounded-full bg-[var(--bg-subtle-hover)]"
        />
      </div>

      <div className="rounded-[26px] border border-[var(--border-base)] bg-[var(--bg-base)] p-5 shadow-[var(--elevation-card-rest)] sm:p-7">
        <div className="flex items-center gap-3.5">
          <span className="h-12 w-12 shrink-0 animate-pulse rounded-2xl bg-[var(--bg-subtle-hover)]" />
          <div className="space-y-2">
            <Bar className="h-4 w-44" />
            <Bar className="h-3 w-64 max-w-[60vw]" />
          </div>
        </div>
        <div className="mt-6 flex items-center gap-3 rounded-[18px] bg-[var(--bg-subtle)] p-1.5 pl-4">
          <Bar className="h-3 flex-1" />
          <span className="h-9 w-28 shrink-0 animate-pulse rounded-xl bg-[var(--bg-base)]" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className="rounded-[16px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-3.5 py-3"
            >
              <Bar className="h-2.5 w-16" />
              <span className="mt-2.5 block h-4 w-24 animate-pulse rounded bg-[var(--bg-subtle-hover)]" />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Bar className="h-4 w-40" />
          <Bar className="h-3 w-64 max-w-[70vw]" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="rounded-[22px] border border-[var(--border-base)] bg-[var(--bg-base)] p-4"
            >
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 shrink-0 animate-pulse rounded-[13px] bg-[var(--bg-subtle-hover)]" />
                <div className="flex-1 space-y-2">
                  <Bar className="h-3.5 w-24" />
                  <Bar className="h-2.5 w-20" />
                </div>
              </div>
              <Bar className="mt-3 h-3 w-full" />
              <Bar className="mt-2 h-3 w-4/5" />
              <span className="mt-4 block h-8 w-24 animate-pulse rounded-full bg-[var(--bg-subtle-hover)]" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">A carregar aplicativos e servidor MCP…</span>
    </div>
  )
}
