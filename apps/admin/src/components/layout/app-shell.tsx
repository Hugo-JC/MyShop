import { useState } from "react"
import { Outlet } from "react-router-dom"
import { Menu, Search } from "lucide-react"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { useAuth } from "@/context/auth-context"
import { CommandPalette } from "./command-palette"
import { SidebarRail } from "./sidebar-rail"

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const { activeStoreName } = useAuth()

  return (
    <div className="flex h-screen w-full overflow-hidden bg-rail-bg">
      {/* Desktop fixed dark sidebar */}
      <div className="hidden md:flex shrink-0">
        <SidebarRail onOpenSearch={() => setSearchOpen(true)} />
      </div>

      {/* Mobile Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" dark className="p-0 w-64">
          <SidebarRail
            onOpenSearch={() => {
              setMobileOpen(false)
              setSearchOpen(true)
            }}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main light workspace */}
      <div className="flex min-w-0 flex-1 flex-col bg-canvas md:rounded-tl-xl overflow-hidden">
        {/* Mobile top header */}
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-border-base bg-rail-bg px-3 text-white md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
            className="rounded-lg p-1.5 hover:bg-rail-surface cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="truncate text-[13px] font-semibold">
            {activeStoreName}
          </span>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Pesquisar"
            className="rounded-lg p-1.5 hover:bg-rail-surface cursor-pointer"
          >
            <Search className="h-4 w-4" />
          </button>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1200px]">
            <Outlet />
          </div>
        </main>
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}
