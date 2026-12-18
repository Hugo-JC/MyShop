import { useMemo, useState, type ReactNode } from "react"
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export type BulkAction<TData> = {
  label: string
  variant?: "secondary" | "outlineDanger"
  onAction: (rows: TData[], clearSelection: () => void) => void
}

export function DataTable<TData>({
  data,
  columns,
  loading = false,
  enableSelection = false,
  bulkActions,
  onRowClick,
  emptyContent,
  pageSize = 15,
  getRowId,
}: {
  data: TData[]
  columns: ColumnDef<TData, unknown>[]
  loading?: boolean
  enableSelection?: boolean
  bulkActions?: BulkAction<TData>[]
  onRowClick?: (row: TData) => void
  emptyContent?: ReactNode
  pageSize?: number
  getRowId?: (row: TData, index: number) => string
}) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const tableColumns = useMemo<ColumnDef<TData, unknown>[]>(() => {
    if (!enableSelection) return columns
    const selectionCol: ColumnDef<TData, unknown> = {
      id: "__select__",
      header: ({ table }) => (
        <div
          className="flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox
            aria-label="Selecionar todos"
            checked={
              table.getIsAllPageRowsSelected()
                ? true
                : table.getIsSomePageRowsSelected()
                  ? "indeterminate"
                  : false
            }
            onCheckedChange={(val) => table.toggleAllPageRowsSelected(!!val)}
          />
        </div>
      ),
      cell: ({ row }) => (
        <div
          className="flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox
            aria-label="Selecionar linha"
            checked={row.getIsSelected()}
            onCheckedChange={(val) => row.toggleSelected(!!val)}
          />
        </div>
      ),
      size: 40,
      enableSorting: false,
    }
    return [selectionCol, ...columns]
  }, [columns, enableSelection])

  const table = useReactTable({
    data,
    columns: tableColumns,
    getRowId,
    state: {
      sorting,
      rowSelection,
    },
    initialState: {
      pagination: { pageSize },
    },
    enableRowSelection: enableSelection,
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const selectedRows = table
    .getSelectedRowModel()
    .rows.map((r) => r.original)

  const clearSelection = () => setRowSelection({})

  if (loading) {
    return (
      <div className="divide-y divide-border-subtle">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-4 w-24 ml-auto" />
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
    )
  }

  if (data.length === 0 && emptyContent) {
    return <div className="p-6">{emptyContent}</div>
  }

  return (
    <div>
      {enableSelection && selectedRows.length > 0 && bulkActions?.length ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-base bg-surface-subtle px-4 py-2">
          <span className="text-[12px] font-medium text-fg-base tabular-nums">
            {selectedRows.length}{" "}
            {selectedRows.length === 1 ? "selecionado" : "selecionados"}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {bulkActions.map((act) => (
              <Button
                key={act.label}
                type="button"
                size="sm"
                variant={act.variant || "secondary"}
                onClick={() => act.onAction(selectedRows, clearSelection)}
              >
                {act.label}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearSelection}
            >
              Limpar
            </Button>
          </div>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr
                key={hg.id}
                className="border-b border-border-subtle bg-surface-subtle/70 text-[11px] font-medium text-fg-subtle"
              >
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      style={{
                        width:
                          header.column.id === "__select__" ? "40px" : undefined,
                      }}
                      className="px-3 py-2.5 font-medium whitespace-nowrap select-none"
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 hover:text-fg-base cursor-pointer"
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {sorted === "asc" ? (
                            <ArrowUp className="h-3 w-3" />
                          ) : sorted === "desc" ? (
                            <ArrowDown className="h-3 w-3" />
                          ) : null}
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
          <tbody className="divide-y divide-border-subtle text-[13px] text-fg-base">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                className={cn(
                  "transition-colors hover:bg-surface-subtle/80",
                  row.getIsSelected() && "bg-[#F4F8FF]",
                  onRowClick && "cursor-pointer"
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-3 py-2.5 align-middle">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {table.getPageCount() > 1 ? (
        <div className="flex items-center justify-between border-t border-border-subtle px-4 py-2.5 text-[12px] text-fg-subtle">
          <span className="tabular-nums">
            Página {table.getState().pagination.pageIndex + 1} de{" "}
            {table.getPageCount()} · {data.length} registos
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
