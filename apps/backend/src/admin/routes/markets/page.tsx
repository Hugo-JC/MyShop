import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Globe2, Plus, Store, Tag } from "../../components/icons"
import { useMemo, useState } from "react"
import { DataTable } from "../../components/shared/data-table"
import { EmptyState } from "../../components/shared/empty-state"
import { FilterBar } from "../../components/shared/filter-bar"
import { PageHeader } from "../../components/shared/page-header"
import { ResourceCard } from "../../components/shared/resource-card"
import { StatusBadge } from "../../components/shared/status-badge"
import { Button } from "../../components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select"
import { adminApi } from "../../lib/admin-api"
import type { MarketRegionItem } from "../../lib/types"

const MarketsPage = () => {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    name: "",
    currency_code: "AOA",
    countriesRaw: "AO",
    tax_rate: "14",
  })

  const { data, isLoading } = useQuery({
    queryKey: ["polaris-markets"],
    queryFn: () => adminApi.getMarketsData(),
  })

  const createMarketMutation = useMutation({
    mutationFn: () =>
      adminApi.createMarketRegion({
        name: form.name.trim(),
        currency_code: form.currency_code,
        countries: form.countriesRaw
          .split(",")
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
        tax_rate: Number(form.tax_rate) || 0,
        automatic_taxes: true,
        payment_providers:
          form.currency_code === "AOA"
            ? ["WhatsApp / Pagamento na Entrega"]
            : ["Manual / WhatsApp"],
        status: "active",
      }),
    onSuccess: (created) => {
      toast.success(`Mercado "${created.name}" adicionado.`)
      setModalOpen(false)
      setForm({ name: "", currency_code: "AOA", countriesRaw: "AO", tax_rate: "14" })
      queryClient.invalidateQueries({ queryKey: ["polaris-markets"] })
    },
    onError: () => {
      toast.error("Não foi possível criar o mercado.")
    },
  })

  const regions = data?.regions ?? []
  const salesChannels = data?.salesChannels ?? []
  const priceLists = data?.priceLists ?? []

  const filteredRegions = useMemo(() => {
    const q = search.trim().toLowerCase()
    return regions.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false
      if (!q) return true
      return (
        r.name.toLowerCase().includes(q) ||
        r.currency_code.toLowerCase().includes(q) ||
        r.countries.some((c) => c.toLowerCase().includes(q))
      )
    })
  }, [regions, search, statusFilter])

  const columns = useMemo<ColumnDef<MarketRegionItem, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Mercado",
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-[var(--fg-base)]">{row.original.name}</p>
            <p className="text-[12px] text-[var(--fg-subtle)]">
              Países: {row.original.countries.join(", ") || "—"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "currency_code",
        header: "Moeda",
        cell: ({ row }) => (
          <span className="font-mono text-[12.5px] font-semibold text-[var(--fg-base)]">
            {row.original.currency_code}
          </span>
        ),
      },
      {
        accessorKey: "automatic_taxes",
        header: "Tributos",
        meta: { align: "right" },
        cell: ({ row }) => (
          <StatusBadge tone={row.original.automatic_taxes ? "green" : "neutral"}>
            {row.original.automatic_taxes ? "Automático" : "Manual"}
          </StatusBadge>
        ),
      },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => (
          <StatusBadge tone={row.original.status === "active" ? "green" : "neutral"}>
            {row.original.status === "active" ? "Ativo" : "Inativo"}
          </StatusBadge>
        ),
      },
    ],
    []
  )

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Mercados"
        subtitle="Regiões comerciais, moedas (AOA / EUR), canais de vendas e listas de preços."
        primaryAction={
          <Button variant="primary" size="md" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Novo mercado
          </Button>
        }
      />

      <ResourceCard noPadding>
        <FilterBar
          tabs={[
            { id: "all", label: "Todos", count: regions.length },
            {
              id: "active",
              label: "Ativos",
              count: regions.filter((r) => r.status === "active").length,
            },
            {
              id: "inactive",
              label: "Inativos",
              count: regions.filter((r) => r.status === "inactive").length,
            },
          ]}
          activeTab={statusFilter}
          onTabChange={(v) => setStatusFilter(v as "all" | "active" | "inactive")}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar mercado, moeda ou país..."
        />
        <DataTable
          data={filteredRegions}
          columns={columns}
          loading={isLoading}
          emptyState={
            <EmptyState
              icon={<Globe2 className="h-5 w-5" />}
              title="Nenhum mercado encontrado"
              description="Crie uma região comercial para definir moeda e impostos."
              actionLabel="Novo mercado"
              onAction={() => setModalOpen(true)}
            />
          }
        />
      </ResourceCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ResourceCard
          title="Canais de vendas"
          description="Montras e aplicações ligadas ao catálogo"
          noPadding
        >
          {salesChannels.length === 0 ? (
            <p className="px-5 py-6 text-[13px] text-[var(--fg-subtle)]">
              Nenhum canal de vendas registado na base de dados.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-base)]">
              {salesChannels.map((channel) => (
                <div
                  key={channel.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-0 bg-[var(--myshop-surface-subtle)] text-[var(--fg-subtle)]">
                      <Store className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[var(--fg-base)]">
                        {channel.name}
                      </p>
                      <p className="truncate text-[12px] text-[var(--fg-subtle)]">
                        {channel.description || "Sem descrição"}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={channel.is_disabled ? "neutral" : "green"}>
                    {channel.is_disabled ? "Pausado" : "Ativo"}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </ResourceCard>

        <ResourceCard
          title="Catálogos e listas de preços"
          description="Regras de preço promocionais e B2B por mercado"
          noPadding
        >
          {priceLists.length === 0 ? (
            <p className="px-5 py-6 text-[13px] text-[var(--fg-subtle)]">
              Nenhuma lista de preços registada na base de dados.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-base)]">
              {priceLists.map((pl) => (
                <div
                  key={pl.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-0 bg-[var(--myshop-surface-subtle)] text-[var(--fg-subtle)]">
                      <Tag className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[var(--fg-base)]">
                        {pl.title}
                      </p>
                      <p className="truncate text-[12px] text-[var(--fg-subtle)]">
                        {pl.prices_count} preço(s) em {pl.currency_code}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={pl.status === "active" ? "green" : "neutral"}>
                    {pl.status === "active" ? "Ativa" : "Rascunho"}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </ResourceCard>
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo mercado regional</DialogTitle>
            <DialogDescription>
              Configure moeda, países atendidos e taxa de imposto padrão.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="market-name">Nome do mercado</Label>
              <Input
                id="market-name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Ex: Angola Províncias"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Moeda</Label>
                <Select
                  value={form.currency_code}
                  onValueChange={(v) => setForm((p) => ({ ...p, currency_code: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AOA">AOA (Kwanza)</SelectItem>
                    <SelectItem value="EUR">EUR (Euro)</SelectItem>
                    <SelectItem value="USD">USD (Dólar)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="market-tax">Taxa IVA (%)</Label>
                <Input
                  id="market-tax"
                  type="number"
                  value={form.tax_rate}
                  onChange={(e) => setForm((p) => ({ ...p, tax_rate: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="market-countries">Códigos de país (ISO 2)</Label>
              <Input
                id="market-countries"
                value={form.countriesRaw}
                onChange={(e) =>
                  setForm((p) => ({ ...p, countriesRaw: e.target.value }))
                }
                placeholder="AO, PT"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!form.name.trim()}
              loading={createMarketMutation.isPending}
              onClick={() => createMarketMutation.mutate()}
            >
              Guardar mercado
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Mercados",
  icon: Globe2,
  rank: 7,
})

export default MarketsPage
