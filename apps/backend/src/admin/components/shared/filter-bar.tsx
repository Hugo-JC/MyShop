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
        "flex flex-col gap-2.5 border-b border-[#EBEBEB] bg-[#FFFFFF] px-4 py-3",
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
                    "inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-[12.5px] transition-colors cursor-pointer",
                    active
                      ? "bg-[#EBEBEB] font-semibold text-[#303030]"
                      : "font-medium text-[#616161] hover:bg-[#F5F5F5] hover:text-[#303030]"
                  )}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && (
                    <span className="text-[11px] text-[#8A8A8A] tabular-nums">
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
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8A8A]" />
            <Input
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-8 pl-8 pr-7 text-[12.5px]"
            />
            {searchValue && (
              <button
                type="button"
                aria-label="Limpar pesquisa"
                onClick={() => onSearchChange("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8A8A8A] hover:text-[#303030] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {filterContent && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary" size="sm" className="h-8 gap-1.5">
                  <Filter className="h-3.5 w-3.5 text-[#616161]" />
                  <span>Filtros</span>
                  {activeFiltersCount > 0 && (
                    <span className="rounded-full bg-[#1A1A1A] px-1.5 text-[10.5px] font-semibold text-white tabular-nums">
                      {activeFiltersCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72">
                <div className="flex flex-col gap-3">
                  {filterContent}
                  {onClearFilters && activeFiltersCount > 0 && (
                    <div className="border-t border-[#EBEBEB] pt-2">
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
                <Button variant="secondary" size="sm" className="h-8 gap-1.5">
                  <ArrowUpDown className="h-3.5 w-3.5 text-[#616161]" />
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
                      option.id === activeSort && "bg-[#F3F3F3] font-semibold"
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
