import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps } from "@medusajs/framework/types"
import { Mail, MapPin, MessageCircle } from "../components/icons"
import { ResourceCard } from "../components/shared/resource-card"
import { StatusBadge } from "../components/shared/status-badge"
import { Button } from "../components/ui/button"

type CustomerSubset = {
  id: string
  email?: string | null
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
  has_account?: boolean
  addresses?: Array<{ city?: string | null; country_code?: string | null }>
}

const CustomerPolarisBarWidget = ({
  data: customer,
}: DetailWidgetProps<CustomerSubset>) => {
  const fullName =
    [customer.first_name, customer.last_name].filter(Boolean).join(" ") ||
    customer.email ||
    "Cliente"
  const city = customer.addresses?.[0]?.city?.trim() || "Sem cidade registada"
  const phone = customer.phone?.replace(/\s+/g, "") || ""

  return (
    <ResourceCard
      title="Contacto Rápido do Cliente"
      description={`${fullName} · ${city}`}
      action={
        <StatusBadge tone={customer.has_account ? "green" : "neutral"}>
          {customer.has_account ? "Conta registada" : "Convidado"}
        </StatusBadge>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--fg-subtle)]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" />
            {city}
          </span>
          {customer.email && (
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              {customer.email}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {phone && (
            <Button asChild size="sm" variant="secondary">
              <a
                href={`https://wa.me/${phone.replace(/^\+/, "")}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Abrir WhatsApp
              </a>
            </Button>
          )}
        </div>
      </div>
    </ResourceCard>
  )
}

export const config = defineWidgetConfig({
  zone: "customer.details",
})

export default CustomerPolarisBarWidget
