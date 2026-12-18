import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Globe, Plus } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { adminApi } from "@/lib/sdk"

export function MarketsPage() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [name, setName] = useState("")
  const [currency, setCurrency] = useState("aoa")
  const [countriesRaw, setCountriesRaw] = useState("ao")
  const [automaticTaxes, setAutomaticTaxes] = useState(true)

  const { data: regions = [], isLoading } = useQuery({
    queryKey: ["regions"],
    queryFn: () => adminApi.listRegions(),
  })

  const createMutation = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error("Indique o nome do mercado/região.")
      return adminApi.createRegion({
        name: name.trim(),
        currency_code: currency,
        automatic_taxes: automaticTaxes,
        countries: countriesRaw
          .split(",")
          .map((c) => c.trim().toLowerCase())
          .filter(Boolean),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["regions"] })
      setModalOpen(false)
      setName("")
      toast.success("Mercado / região criado com sucesso.")
    },
    onError: (err) =>
      toast.error(
        err instanceof Error ? err.message : "Erro ao criar mercado."
      ),
  })

  return (
    <div>
      <PageHeader
        title="Mercados e regiões"
        subtitle="Configure moedas (AOA, EUR, USD), países de envio e impostos automáticos."
        icon={<Globe className="h-4 w-4" strokeWidth={1.75} />}
        primaryAction={{
          label: "Novo mercado",
          onClick: () => setModalOpen(true),
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {isLoading
          ? null
          : regions.map((region) => (
              <ResourceCard
                key={region.id}
                title={region.name}
                headerAction={
                  <StatusBadge
                    status="active"
                    label={region.currency_code.toUpperCase()}
                  />
                }
              >
                <div className="space-y-2.5 text-[13px]">
                  <div className="flex justify-between">
                    <span className="text-fg-subtle">Países abrangidos</span>
                    <span className="font-medium text-fg-base">
                      {region.countries.map((c) => c.display_name).join(", ") ||
                        "—"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-subtle">Imposto (IVA)</span>
                    <span className="text-fg-base tabular-nums">
                      {region.automatic_taxes
                        ? `Automático (${region.tax_rate ?? 14}%)`
                        : "Manual"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-subtle">Provedores</span>
                    <span className="text-fg-base">
                      {region.payment_providers
                        .map((p) => p.id.replace("pp_", "").toUpperCase())
                        .join(" · ") || "—"}
                    </span>
                  </div>
                </div>
              </ResourceCard>
            ))}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar novo mercado</DialogTitle>
            <DialogDescription>
              Adicione uma região comercial com moeda e países específicos.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 p-5">
            <div className="space-y-1.5">
              <Label htmlFor="reg-name">Nome do mercado</Label>
              <Input
                id="reg-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: SADC / África Austral"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Moeda</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aoa">Kwanza (AOA)</SelectItem>
                    <SelectItem value="eur">Euro (EUR)</SelectItem>
                    <SelectItem value="usd">Dólar (USD)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-iso">Códigos ISO dos países</Label>
                <Input
                  id="reg-iso"
                  value={countriesRaw}
                  onChange={(e) => setCountriesRaw(e.target.value)}
                  placeholder="ao, na, mz"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border-subtle px-3 py-2.5">
              <span className="text-[13px] font-medium">
                Calcular impostos automaticamente
              </span>
              <Switch
                checked={automaticTaxes}
                onCheckedChange={setAutomaticTaxes}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? "A guardar..." : "Criar mercado"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
