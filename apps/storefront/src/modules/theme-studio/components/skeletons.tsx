export function SidebarAppsSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-1 px-3 py-1">
      {[0, 1].map((index) => (
        <div key={index} className="flex items-center gap-2.5 py-1.5">
          <span className="h-6 w-6 shrink-0 animate-pulse rounded-lg bg-white/[0.09]" />
          <span
            className={`h-3 animate-pulse rounded-md bg-white/[0.08] ${
              index === 0 ? "w-24" : "w-16"
            }`}
          />
        </div>
      ))}
    </div>
  )
}

function DarkBar({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse rounded-md bg-white/[0.09] ${className}`}
    />
  )
}

function LightBar({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse rounded-md bg-[#E9E9EC] ${className}`}
    />
  )
}

/** Full-viewport loading state that mirrors the studio shell (dark rail + white workspace). */
export function ThemeStudioShellSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="A carregar o estúdio de temas"
      className="theme-admin-shell fixed inset-0 z-[200] flex overflow-hidden bg-[#F6F6F7]"
    >
      <aside className="hidden h-full w-[248px] shrink-0 flex-col bg-[#111214] px-3 pb-3 lg:flex">
        <div className="flex h-16 items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-8 w-8 animate-pulse rounded-[10px] bg-white/[0.16]"
            />
            <DarkBar className="h-3.5 w-24" />
          </div>
          <span
            aria-hidden="true"
            className="h-8 w-8 animate-pulse rounded-lg bg-white/[0.07]"
          />
        </div>

        <span
          aria-hidden="true"
          className="mt-2 h-10 w-full animate-pulse rounded-xl bg-white/[0.065]"
        />

        <div className="mt-4 space-y-1.5">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex h-10 items-center gap-3 px-3">
              <span
                aria-hidden="true"
                className="h-[17px] w-[17px] shrink-0 animate-pulse rounded-md bg-white/[0.1]"
              />
              <DarkBar
                className={`h-3 ${index === 0 ? "w-16" : index === 1 ? "w-28" : index === 2 ? "w-12" : "w-20"}`}
              />
            </div>
          ))}
        </div>

        <div className="mt-6">
          <div className="px-3 pb-2">
            <DarkBar className="h-2.5 w-24" />
          </div>
          <div className="rounded-2xl bg-white/[0.055] p-1.5">
            <div className="flex h-10 items-center gap-2.5 rounded-xl bg-white/[0.09] px-2.5">
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-pulse rounded bg-white/[0.14]"
              />
              <DarkBar className="h-3 w-20" />
            </div>
            <div className="mt-1 space-y-1 pl-3">
              <div className="flex h-8 items-center px-3">
                <DarkBar className="h-3 w-14" />
              </div>
              <div className="flex h-8 items-center px-3">
                <DarkBar className="h-3 w-16" />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <div className="px-3 pb-2">
            <DarkBar className="h-2.5 w-12" />
          </div>
          <div className="space-y-1.5">
            {[0, 1].map((index) => (
              <div key={index} className="flex h-9 items-center gap-2.5 px-3">
                <span
                  aria-hidden="true"
                  className="h-6 w-6 shrink-0 animate-pulse rounded-lg bg-white/[0.09]"
                />
                <DarkBar className={index === 0 ? "h-3 w-24" : "h-3 w-16"} />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-auto space-y-2.5 border-t border-white/[0.07] pt-3">
          <div className="flex items-center gap-2.5 rounded-2xl bg-white/[0.055] px-2.5 py-2.5">
            <span
              aria-hidden="true"
              className="h-8 w-8 shrink-0 animate-pulse rounded-[10px] bg-white/[0.14]"
            />
            <div className="flex-1 space-y-1.5">
              <DarkBar className="h-3 w-24" />
              <DarkBar className="h-2.5 w-16" />
            </div>
          </div>
          <div className="space-y-1.5 px-1 pt-1">
            <DarkBar className="h-3 w-40" />
            <DarkBar className="h-2.5 w-24" />
          </div>
          <span
            aria-hidden="true"
            className="block h-10 w-full animate-pulse rounded-[14px] bg-white/[0.18]"
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-[#E9E9EC] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-8 w-8 animate-pulse rounded-lg bg-[#E9E9EC]"
            />
            <LightBar className="h-3.5 w-28" />
          </div>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-9 w-36 animate-pulse rounded-full bg-[#EFEFF2]"
            />
            <span
              aria-hidden="true"
              className="h-9 w-9 animate-pulse rounded-full bg-[#EFEFF2]"
            />
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-hidden px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-8">
            <span
              aria-hidden="true"
              className="block h-[300px] w-full animate-pulse rounded-[28px] bg-[#E9E9EC] sm:h-[420px]"
            />

            <div className="flex items-center justify-between gap-4">
              <div className="space-y-2">
                <LightBar className="h-5 w-44" />
                <LightBar className="h-3 w-64 max-w-[70vw]" />
              </div>
              <span
                aria-hidden="true"
                className="h-9 w-56 animate-pulse rounded-full bg-[#E9E9EC]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="rounded-[24px] border border-[#ECECEF] bg-white p-3"
                >
                  <span
                    aria-hidden="true"
                    className="block h-[150px] w-full animate-pulse rounded-[18px] bg-[#F1F1F3]"
                  />
                  <div className="flex flex-col gap-2 p-2 pt-3">
                    <LightBar className="h-3.5 w-2/3" />
                    <LightBar className="h-3 w-full" />
                    <LightBar className="h-3 w-4/5" />
                    <span
                      aria-hidden="true"
                      className="mt-2 h-8 w-24 animate-pulse rounded-full bg-[#EFEFF2]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <span className="sr-only">A carregar o estúdio de temas…</span>
    </div>
  )
}
