import { Truck } from "lucide-react"
import { MoneyDisplay } from "@/components/shared/money-display"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"

const SHIPPING_ZONES = [
  {
    name: "Luanda Metropolitana (Entrega 24h)",
    areas: "Talatona, Luanda Centro, Viana, Kilamba",
    rate: 2500,
    currency: "aoa",
    status: "active",
  },
  {
    name: "Outras Províncias de Angola",
    areas: "Benguela, Huambo, Huíla, Cabinda",
    rate: 6500,
    currency: "aoa",
    status: "active",
  },
  {
    name: "Europa (Envio Expresso)",
    areas: "Portugal, Espanha",
    rate: 18,
    currency: "eur",
    status: "active",
  },
]

export function ShippingSettingsPage() {
  return (
    <ResourceCard
      title="Zonas e tarifas de entrega"
      description="Opções de envio apresentadas aos clientes durante o checkout."
      noPadding
    >
      <div className="divide-y divide-border-subtle">
        {SHIPPING_ZONES.map((zone) => (
          <div
            key={zone.name}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-border-base bg-surface-subtle text-fg-base">
                <Truck className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <p className="font-medium text-fg-base">{zone.name}</p>
                <p className="text-[12px] text-fg-subtle">{zone.areas}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-medium text-fg-base">
                <MoneyDisplay amount={zone.rate} currencyCode={zone.currency} />
              </span>
              <StatusBadge status={zone.status} />
            </div>
          </div>
        ))}
      </div>
    </ResourceCard>
  )
}
