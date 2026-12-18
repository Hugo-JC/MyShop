import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Boxes, Check, MapPin } from "lucide-react"
import { toast } from "sonner"
import { DataTable } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterBar } from "@/components/shared/filter-bar"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { adminApi } from "@/lib/sdk"
import type { AdminInventoryItem } from "@/lib/types"

export function InventoryPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [selectedLocation, setSelectedLocation] = useState<string>("all")
  const [draftQuantities, setDraftQuantities] = useState<Record<string, string>>(
    {}
  )

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["inventory"],
    queryFn: () => adminApi.listInventory(),
  })

  const { data: locations = [] } = useQuery({
    queryKey: ["stock-locations"],
    queryFn: () => adminApi.listStockLocations(),
  })

  const adjustMutation = useMutation({
    mutationFn: ({
      itemId,
      locationId,
      qty,
    }: {
      itemId: string
      locationId: string
      qty: number
    }) => adminApi.adjustInventory(itemId, locationId, qty),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
      setDraftQuantities((prev) => {
        const copy = { ...prev }
        delete copy[updated.id]
        return copy
      })
      toast.success(`Estoque atualizado para ${updated.sku}.`)
    },
    onError: () => toast.error("Não foi possível atualizar o estoque."),
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      if (selectedLocation !== "all") {
        const hasLoc = item.location_levels.some(
          (l) => l.location_id === selectedLocation
        )
        if (!hasLoc) return false
      }
      if (!q) return true
      return (
        item.sku.toLowerCase().includes(q) ||
        (item.title ?? "").toLowerCase().includes(q)
      )
    })
  }, [items, search, selectedLocation])

  const columns: ColumnDef<AdminInventoryItem, unknown>[] = [
    {
      accessorKey: "title",
      header: "Produto / Variante",
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-fg-base">
            {row.original.title || row.original.sku}
          </p>
          <p className="font-mono text-[11px] text-fg-muted">
            SKU: {row.original.sku}
          </p>
        </div>
      ),
    },
    {
      id: "location",
      header: "Localização",
      cell: ({ row }) => (
        <span className="text-[12px] text-fg-subtle">
          {row.original.location_levels[0]?.location_name || "Armazém principal"}
        </span>
      ),
    },
    {
      accessorKey: "reserved_quantity",
      header: "Reservado",
      cell: ({ row }) => (
        <span className="tabular-nums text-fg-subtle">
          {row.original.reserved_quantity}
        </span>
      ),
    },
    {
      id: "available",
      header: "Disponível",
      cell: ({ row }) => {
        const level = row.original.location_levels[0]
        const available =
          level?.available_quantity ??
          Math.max(
            0,
            row.original.stocked_quantity - row.original.reserved_quantity
          )
        return (
          <span
            className={
              available <= 5
                ? "font-semibold text-[#8E1F0B] tabular-nums"
                : "font-medium text-fg-base tabular-nums"
            }
          >
            {available}
          </span>
        )
      },
    },
    {
      id: "stocked",
      header: "Em estoque (ajustar)",
      cell: ({ row }) => {
        const item = row.original
        const level = item.location_levels[0]
        const locationId = level?.location_id || locations[0]?.id || "sloc_luanda"
        const current = String(level?.stocked_quantity ?? item.stocked_quantity)
        const val = draftQuantities[item.id] ?? current
        const changed = val !== current

        return (
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              min={0}
              value={val}
              onChange={(e) =>
                setDraftQuantities((prev) => ({
                  ...prev,
                  [item.id]: e.target.value,
                }))
              }
              className="h-7 w-20 text-[12px] tabular-nums"
            />
            {changed ? (
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={adjustMutation.isPending}
                onClick={() =>
                  adjustMutation.mutate({
                    itemId: item.id,
                    locationId,
                    qty: Math.max(0, Number(val) || 0),
                  })
                }
              >
                <Check className="h-3.5 w-3.5" />
                Guardar
              </Button>
            ) : null}
          </div>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Estoque"
        icon={<Boxes className="h-4 w-4" strokeWidth={1.75} />}
        actions={
          <div className="w-56">
            <Select
              value={selectedLocation}
              onValueChange={setSelectedLocation}
            >
              <SelectTrigger>
                <div className="flex items-center gap-1.5 truncate">
                  <MapPin className="h-3.5 w-3.5 text-fg-muted shrink-0" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os armazéns</SelectItem>
                {locations.map((loc) => (
                  <SelectItem key={loc.id} value={loc.id}>
                    {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <ResourceCard noPadding>
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar por produto ou SKU..."
        />

        <DataTable
          data={filtered}
          columns={columns}
          loading={isLoading}
          getRowId={(r) => r.id}
          emptyContent={
            <EmptyState
              icon={<Boxes className="h-5 w-5" />}
              title="Sem itens de estoque"
              description="Crie produtos com controlo de estoque ativo para gerir quantidades por armazém."
              actionLabel="Ver produtos"
              actionHref="/produtos"
            />
          }
        />
      </ResourceCard>
    </div>
  )
}
