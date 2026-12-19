import * as React from "react"
import { ArrowUpDown, Filter, Search, X } from "lucide-react"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"

export interface FilterTab {
  id: string
  label: string
  count?: number
}

export interface SortOption {
  id: string
  label: string
}

export interface FilterBarProps {
  tabs?: FilterTab[]
  activeTab?: string
  onTabChange?: (tabId: string) => void
  searchValue: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  sortOptions?: SortOption[]
  activeSort?: string
  onSortChange?: (sortId: string) => void
  filterContent?: React.ReactNode
  activeFiltersCount?: number
  onClearFilters?: () => void
  rightSlot?: React.ReactNode
  className?: string
}

export const FilterBar = ({
  tabs,
  activeTab,
  onTabChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Pesquisar...",
  sortOptions,
  activeSort,
  onSortChange,
  filterContent,
  activeFiltersCount = 0,
  onClearFilters,
  rightSlot,
  className,
}: FilterBarProps) => {
  const activeSortLabel = sortOptions?.find((s) => s.id === activeSort)?.label

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 border-b border-[var(--border-base)] bg-[var(--bg-base)] px-4 py-3",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {tabs && tabs.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1" role="tablist">
            {tabs.map((tab) => {
              const active = tab.id === activeTab
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTabChange?.(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[12.5px] transition-colors duration-150 cursor-pointer",
                    active
                      ? "bg-[var(--myshop-surface-selected)] font-medium text-[var(--fg-interactive)]"
                      : "font-medium text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)]"
                  )}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && (
                    <span className="text-[11.5px] text-[var(--fg-muted)] tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
            <Input
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 pl-8.5 pr-8 text-[13px]"
            />
            {searchValue && (
              <button
                type="button"
                aria-label="Limpar pesquisa"
                onClick={() => onSearchChange("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--fg-muted)] hover:text-[var(--fg-base)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {filterContent && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary" size="sm" className="h-9 gap-1.5">
                  <Filter className="h-3.5 w-3.5 text-[var(--fg-subtle)]" />
                  <span>Filtros</span>
                  {activeFiltersCount > 0 && (
                    <span className="rounded-[6px] bg-[var(--button-inverted)] px-1.5 text-[11px] font-medium text-[var(--button-inverted-fg)] tabular-nums">
                      {activeFiltersCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72">
                <div className="flex flex-col gap-3">
                  {filterContent}
                  {onClearFilters && activeFiltersCount > 0 && (
                    <div className="border-t border-[var(--border-base)] pt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-center"
                        onClick={onClearFilters}
                      >
                        Limpar filtros
                      </Button>
                    </div>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}

          {sortOptions && sortOptions.length > 0 && onSortChange && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm" className="h-9 gap-1.5">
                  <ArrowUpDown className="h-3.5 w-3.5 text-[var(--fg-subtle)]" />
                  <span className="hidden sm:inline">
                    {activeSortLabel || "Ordenar"}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {sortOptions.map((option) => (
                  <DropdownMenuItem
                    key={option.id}
                    onClick={() => onSortChange(option.id)}
                    className={cn(
                      option.id === activeSort &&
                        "bg-[var(--myshop-surface-selected)] font-medium text-[var(--fg-interactive)]"
                    )}
                  >
                    {option.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {rightSlot}
        </div>
      </div>
    </div>
  )
}
