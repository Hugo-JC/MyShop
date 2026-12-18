import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { MoneyDisplay } from "@/components/shared/money-display"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { adminApi } from "@/lib/sdk"
import { formatDate } from "@/lib/utils"

export function CustomerFormPage() {
  const { id } = useParams<{ id: string }>()
  const isNew = !id || id === "novo"
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: existing } = useQuery({
    queryKey: ["customer", id],
    queryFn: () => adminApi.getCustomer(id!),
    enabled: !isNew && Boolean(id),
  })

  const { data: allOrders = [] } = useQuery({
    queryKey: ["orders"],
    queryFn: () => adminApi.listOrders(),
    enabled: !isNew,
  })

  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("+244 ")
  const [address1, setAddress1] = useState("")
  const [city, setCity] = useState("Luanda")
  const [province, setProvince] = useState("Luanda")
  const [note, setNote] = useState("")

  useEffect(() => {
    if (!existing) return
    setFirstName(existing.first_name || "")
    setLastName(existing.last_name || "")
    setEmail(existing.email)
    setPhone(existing.phone || "+244 ")
    const addr = existing.addresses?.[0]
    setAddress1(addr?.address_1 || "")
    setCity(addr?.city || "Luanda")
    setProvince(addr?.province || "Luanda")
    setNote((existing.metadata?.note as string) || "")
  }, [existing])

  const customerOrders = !isNew
    ? allOrders.filter(
        (o) => o.customer_id === id || o.email === existing?.email
      )
    : []

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!email.trim()) throw new Error("O email do cliente é obrigatório.")
      return adminApi.createCustomer({
        email: email.trim(),
        first_name: firstName.trim() || null,
        last_name: lastName.trim() || null,
        phone: phone.trim() || null,
        addresses: address1.trim()
          ? [
              {
                id: `addr_${Date.now()}`,
                address_1: address1.trim(),
                city: city.trim() || "Luanda",
                province: province.trim() || undefined,
                country_code: "ao",
                is_default_shipping: true,
              },
            ]
          : [],
        metadata: note.trim() ? { note: note.trim() } : null,
      })
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["customers"] })
      toast.success("Cliente guardado com sucesso.")
      navigate(`/clientes/${created.id}`, { replace: true })
    },
    onError: (err) =>
      toast.error(
        err instanceof Error ? err.message : "Erro ao guardar cliente."
      ),
  })

  const fullName =
    [firstName, lastName].filter(Boolean).join(" ") || email || "Novo cliente"

  return (
    <div>
      <PageHeader
        title={isNew ? "Novo cliente" : fullName}
        backHref="/clientes"
        backLabel="Voltar para Clientes"
        isDirty={isNew}
        saving={saveMutation.isPending}
        onSave={() => saveMutation.mutate()}
        onDiscard={() => navigate("/clientes")}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {!isNew && existing ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border-base bg-surface p-4">
                <p className="text-[12px] text-fg-subtle">Total gasto</p>
                <p className="mt-1 text-[20px] font-semibold text-fg-base">
                  <MoneyDisplay
                    amount={existing.total_spent ?? 0}
                    currencyCode="aoa"
                  />
                </p>
              </div>
              <div className="rounded-xl border border-border-base bg-surface p-4">
                <p className="text-[12px] text-fg-subtle">Pedidos efetuados</p>
                <p className="mt-1 text-[20px] font-semibold text-fg-base tabular-nums">
                  {customerOrders.length || existing.orders_count || 0}
                </p>
              </div>
            </div>
          ) : null}

          <ResourceCard title="Visão geral do cliente">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cust-first">Nome</Label>
                <Input
                  id="cust-first"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  disabled={!isNew}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cust-last">Apelido</Label>
                <Input
                  id="cust-last"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  disabled={!isNew}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cust-email">Email</Label>
                <Input
                  id="cust-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!isNew}
                  placeholder="cliente@exemplo.ao"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cust-phone">Telefone</Label>
                <Input
                  id="cust-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={!isNew}
                  placeholder="+244 923 000 000"
                />
              </div>
            </div>
          </ResourceCard>

          <ResourceCard title="Morada principal">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="cust-addr">Endereço</Label>
                <Input
                  id="cust-addr"
                  value={address1}
                  onChange={(e) => setAddress1(e.target.value)}
                  disabled={!isNew}
                  placeholder="Rua, prédio, apartamento..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cust-city">Cidade / Município</Label>
                <Input
                  id="cust-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={!isNew}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cust-prov">Província</Label>
                <Input
                  id="cust-prov"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  disabled={!isNew}
                />
              </div>
            </div>
          </ResourceCard>

          {!isNew ? (
            <ResourceCard title="Histórico de pedidos" noPadding>
              {customerOrders.length > 0 ? (
                <div className="divide-y divide-border-subtle">
                  {customerOrders.map((order) => (
                    <Link
                      key={order.id}
                      to={`/pedidos/${order.id}`}
                      className="flex items-center justify-between px-4 py-3 hover:bg-surface-subtle/70 transition-colors"
                    >
                      <div>
                        <p className="font-medium text-fg-base">
                          Pedido #{order.display_id}
                        </p>
                        <p className="text-[11px] text-fg-muted">
                          {formatDate(order.created_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={order.payment_status} />
                        <span className="font-medium text-fg-base">
                          <MoneyDisplay
                            amount={order.total}
                            currencyCode={order.currency_code}
                          />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-[13px] text-fg-subtle">
                  Este cliente ainda não realizou pedidos.
                </div>
              )}
            </ResourceCard>
          ) : null}
        </div>

        <div className="space-y-5">
          <ResourceCard title="Notas internas">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={!isNew}
              placeholder="Preferências de entrega ou contacto..."
            />
          </ResourceCard>
        </div>
      </div>
    </div>
  )
}
