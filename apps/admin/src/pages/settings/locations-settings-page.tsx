import { useQuery } from "@tanstack/react-query"
import { MapPin } from "lucide-react"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { adminApi } from "@/lib/sdk"

export function LocationsSettingsPage() {
  const { data: locations = [] } = useQuery({
    queryKey: ["stock-locations"],
    queryFn: () => adminApi.listStockLocations(),
  })

  return (
    <ResourceCard
      title="Locais de estoque e armazéns"
      description="Centros de expedição usados para cálculo de disponibilidade e envios."
      noPadding
    >
      <div className="divide-y divide-border-subtle">
        {locations.map((loc) => (
          <div
            key={loc.id}
            className="flex items-center justify-between gap-4 px-4 py-3.5"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-border-base bg-surface-subtle text-fg-base">
                <MapPin className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <p className="font-medium text-fg-base">{loc.name}</p>
                <p className="text-[12px] text-fg-subtle">
                  {[
                    loc.address?.address_1,
                    loc.address?.city,
                    loc.address?.country_code?.toUpperCase(),
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Sem endereço definido"}
                </p>
              </div>
            </div>
            <StatusBadge status="active" label="Ativo" />
          </div>
        ))}
      </div>
    </ResourceCard>
  )
}
