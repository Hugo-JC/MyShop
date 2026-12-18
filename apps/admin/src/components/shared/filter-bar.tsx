import { ArrowUpDown, Search, SlidersHorizontal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export type FilterTab = {
  id: string
  label: string
  count?: number
}

export type SortOption = {
  id: string
  label: string
}

export function FilterBar({
  tabs,
  activeTab,
  onTabChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Pesquisar...",
  sortOptions,
  activeSort,
  onSortChange,
  extraFilters,
}: {
  tabs?: FilterTab[]
  activeTab?: string
  onTabChange?: (tabId: string) => void
  searchValue: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  sortOptions?: SortOption[]
  activeSort?: string
  onSortChange?: (sortId: string) => void
  extraFilters?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2.5 border-b border-border-subtle px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      {tabs && tabs.length > 0 && onTabChange ? (
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-surface-hover text-fg-base"
                    : "text-fg-subtle hover:bg-surface-subtle hover:text-fg-base"
                )}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" ? (
                  <span className="tabular-nums text-[11px] text-fg-muted">
                    {tab.count}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      ) : (
        <div />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-64">
          <Input
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            prefixSlot={<Search className="h-3.5 w-3.5" strokeWidth={1.75} />}
            suffixSlot={
              searchValue ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Limpar pesquisa"
                  className="rounded p-0.5 hover:bg-surface-hover text-fg-muted hover:text-fg-base cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              ) : undefined
            }
          />
        </div>

        {extraFilters ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="secondary" size="md">
                <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
                Filtrar
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64">
              {extraFilters}
            </PopoverContent>
          </Popover>
        ) : null}

        {sortOptions && sortOptions.length > 0 && onSortChange ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="secondary" size="md">
                <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                Ordenar
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-1.5">
              <div className="space-y-0.5">
                {sortOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSortChange(opt.id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] cursor-pointer",
                      activeSort === opt.id
                        ? "bg-surface-hover font-medium text-fg-base"
                        : "text-fg-subtle hover:bg-surface-subtle hover:text-fg-base"
                    )}
                  >
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : null}
      </div>
    </div>
  )
}
