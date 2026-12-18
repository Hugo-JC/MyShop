import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { ResourceCard } from "@/components/shared/resource-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAuth } from "@/context/auth-context"
import { resetSandboxState } from "@/lib/medusa-sandbox"
import { adminApi } from "@/lib/sdk"

export function GeneralSettingsPage() {
  const queryClient = useQueryClient()
  const { mode, setActiveStoreName } = useAuth()

  const { data: profile } = useQuery({
    queryKey: ["store-profile"],
    queryFn: () => adminApi.getStoreProfile(),
  })

  const [name, setName] = useState("")
  const [supportEmail, setSupportEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [currency, setCurrency] = useState("aoa")
  const [timezone, setTimezone] = useState("Africa/Luanda")

  useEffect(() => {
    if (!profile) return
    setName(profile.name)
    setSupportEmail(profile.support_email)
    setPhone(profile.phone)
    setCurrency(profile.default_currency_code)
    setTimezone(profile.timezone)
  }, [profile])

  const saveMutation = useMutation({
    mutationFn: () =>
      adminApi.updateStoreProfile({
        name: name.trim(),
        support_email: supportEmail.trim(),
        phone: phone.trim(),
        default_currency_code: currency,
        timezone,
      }),
    onSuccess: () => {
      if (name.trim()) setActiveStoreName(name.trim())
      queryClient.invalidateQueries({ queryKey: ["store-profile"] })
      toast.success("Definições gerais guardadas.")
    },
    onError: () => toast.error("Não foi possível guardar as definições."),
  })

  const handleResetSandbox = () => {
    resetSandboxState()
    queryClient.invalidateQueries()
    toast.success("Dados de demonstração restaurados.")
  }

  return (
    <div className="space-y-5">
      <ResourceCard
        title="Detalhes da loja"
        description="Informações principais exibidas em faturas, emails e notificações."
        footer={
          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? "A guardar..." : "Guardar alterações"}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="set-name">Nome da loja</Label>
            <Input
              id="set-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-email">Email de suporte</Label>
            <Input
              id="set-email"
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-phone">Telefone de contacto</Label>
            <Input
              id="set-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Moeda principal</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="aoa">Kwanza Angolano (AOA · Kz)</SelectItem>
                <SelectItem value="eur">Euro (EUR · €)</SelectItem>
                <SelectItem value="usd">Dólar Americano (USD · $)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="set-tz">Fuso horário</Label>
            <Input
              id="set-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            />
          </div>
        </div>
      </ResourceCard>

      {mode === "sandbox" ? (
        <ResourceCard
          title="Ambiente Sandbox local"
          description="Os dados deste preview estão guardados localmente no navegador."
        >
          <Button
            type="button"
            variant="secondary"
            onClick={handleResetSandbox}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar dados iniciais de demonstração
          </Button>
        </ResourceCard>
      ) : null}
    </div>
  )
}
