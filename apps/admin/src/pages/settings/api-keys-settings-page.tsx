import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Copy, Plus } from "lucide-react"
import { toast } from "sonner"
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
import { adminApi } from "@/lib/sdk"
import { formatShortDate } from "@/lib/utils"

export function ApiKeysSettingsPage() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [type, setType] = useState<"publishable" | "secret">("publishable")

  const { data: keys = [] } = useQuery({
    queryKey: ["api-keys"],
    queryFn: () => adminApi.listApiKeys(),
  })

  const createMutation = useMutation({
    mutationFn: () => {
      if (!title.trim()) throw new Error("Indique um nome para a chave.")
      return adminApi.createApiKey(title.trim(), type)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] })
      setModalOpen(false)
      setTitle("")
      toast.success("Chave API gerada com sucesso.")
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Erro ao gerar chave."),
  })

  const copyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token)
      toast.success("Chave copiada para a área de transferência.")
    } catch {
      toast.error("Não foi possível copiar automaticamente.")
    }
  }

  return (
    <>
      <ResourceCard
        title="Chaves de API"
        description="Tokens publicáveis para a montra web e chaves secretas de integração."
        headerAction={
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => setModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Gerar chave
          </Button>
        }
        noPadding
      >
        <div className="divide-y divide-border-subtle">
          {keys.map((k) => (
            <div
              key={k.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-fg-base">{k.title}</p>
                  <StatusBadge
                    status={k.type === "publishable" ? "info" : "warning"}
                    label={
                      k.type === "publishable" ? "Publicável" : "Secreta"
                    }
                  />
                </div>
                <p className="mt-1 font-mono text-[11px] text-fg-muted">
                  {k.token} · Criada em {formatShortDate(k.created_at)}
                </p>
              </div>

              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void copyToken(k.token)}
              >
                <Copy className="h-3.5 w-3.5" />
                Copiar
              </Button>
            </div>
          ))}
        </div>
      </ResourceCard>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova chave de API</DialogTitle>
            <DialogDescription>
              Crie um token de acesso para a loja virtual ou integrações externas.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 p-5">
            <div className="space-y-1.5">
              <Label htmlFor="key-title">Nome identificador</Label>
              <Input
                id="key-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Montra Mobile App"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select
                value={type}
                onValueChange={(v) => setType(v as "publishable" | "secret")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="publishable">Publicável (Storefront)</SelectItem>
                  <SelectItem value="secret">Secreta (Admin / ERP)</SelectItem>
                </SelectContent>
              </Select>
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
              {createMutation.isPending ? "A gerar..." : "Gerar chave"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
