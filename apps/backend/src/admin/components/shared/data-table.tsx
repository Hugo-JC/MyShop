import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"
import { ChevronDown, ChevronUp } from "../icons"
import * as React from "react"
import { cn } from "../../lib/utils"
import { Checkbox } from "../ui/checkbox"
import { Skeleton } from "../ui/skeleton"

export interface DataTableProps<TData> {
  data: TData[]
  columns: ColumnDef<TData, unknown>[]
  getRowId?: (row: TData, index: number) => string
  loading?: boolean
  selectable?: boolean
  onRowClick?: (row: TData) => void
  bulkActions?: (selectedRows: TData[], clearSelection: () => void) => React.ReactNode
  emptyState?: React.ReactNode
  getRowClassName?: (row: TData) => string | undefined
  className?: string
}

export function DataTable<TData>({
  data,
  columns,
  getRowId,
  loading = false,
  selectable = false,
  onRowClick,
  bulkActions,
  emptyState,
  getRowClassName,
  className,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})

  const tableColumns = React.useMemo<ColumnDef<TData, unknown>[]>(() => {
    if (!selectable) return columns
    const selectColumn: ColumnDef<TData, unknown> = {
      id: "_select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected()
              ? true
              : table.getIsSomePageRowsSelected()
                ? "indeterminate"
                : false
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(Boolean(value))}
          aria-label="Selecionar todas as linhas"
        />
      ),
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
            aria-label="Selecionar linha"
          />
        </div>
      ),
      enableSorting: false,
      size: 40,
    }
    return [selectColumn, ...columns]
  }, [columns, selectable])

  const table = useReactTable({
    data,
    columns: tableColumns,
    getRowId,
    state: {
      sorting,
      rowSelection,
    },
    enableRowSelection: selectable,
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original)
  const clearSelection = () => setRowSelection({})

  if (loading) {
    return (
      <div className={cn("divide-y divide-[var(--border-base)]", className)}>
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="flex h-[48px] items-center gap-4 px-4">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="ml-auto h-4 w-20" />
          </div>
        ))}
      </div>
    )
  }

  if (data.length === 0 && emptyState) {
    return <div className={className}>{emptyState}</div>
  }

  return (
    <div className={cn("relative overflow-hidden rounded-[14px] bg-[var(--bg-base)]", className)}>
      {selectable && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-base)] bg-[var(--myshop-surface-selected)] px-4 py-2.5">
          <span className="text-[12.5px] font-medium text-[var(--fg-base)] tabular-nums">
            {selectedRows.length} selecionado(s)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions?.(selectedRows, clearSelection)}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr
                key={headerGroup.id}
                className="border-b border-[var(--border-base)] bg-[var(--myshop-surface-subtle)]"
              >
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  const meta = header.column.columnDef.meta as
                    | { align?: "left" | "right" }
                    | undefined

                  return (
                    <th
                      key={header.id}
                      style={{
                        width: header.getSize() !== 150 ? header.getSize() : undefined,
                      }}
                      className={cn(
                        "h-10 px-4 text-[12px] font-medium text-[var(--fg-subtle)] whitespace-nowrap select-none",
                        meta?.align === "right" && "text-right"
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            "inline-flex items-center gap-1 hover:text-[var(--fg-base)] cursor-pointer",
                            meta?.align === "right" && "ml-auto"
                          )}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {sorted === "asc" && <ChevronUp className="h-3.5 w-3.5" />}
                          {sorted === "desc" && <ChevronDown className="h-3.5 w-3.5" />}
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>

          <tbody className="divide-y divide-[var(--border-base)] bg-[var(--bg-base)]">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => onRowClick?.(row.original)}
                className={cn(
                  "h-[48px] transition-colors duration-150",
                  row.getIsSelected()
                    ? "bg-[var(--myshop-surface-selected)]"
                    : "hover:bg-[var(--bg-subtle-hover)]",
                  getRowClassName?.(row.original),
                  onRowClick && "cursor-pointer"
                )}
              >
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta as
                    | { align?: "left" | "right" }
                    | undefined

                  return (
                    <td
                      key={cell.id}
                      className={cn(
                        "px-4 py-2.5 text-[13px] text-[var(--fg-base)] align-middle",
                        meta?.align === "right" && "text-right tabular-nums"
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
