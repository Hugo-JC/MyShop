import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { AlertTriangle, Trash2, Users } from "../../../components/icons"
import { PageHeader } from "../../../components/shared/page-header"
import { ResourceCard } from "../../../components/shared/resource-card"
import { StatusBadge } from "../../../components/shared/status-badge"
import { Button } from "../../../components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog"
import { Input } from "../../../components/ui/input"
import { Label } from "../../../components/ui/label"
import { sdk } from "../../../lib/client"

type Account = {
  id: string
  email: string
  first_name?: string | null
  last_name?: string | null
  created_at?: string
  store_count: number
  is_current: boolean
}

const displayName = (a: Account) =>
  [a.first_name, a.last_name].filter(Boolean).join(" ") || a.email

const initials = (a: Account) =>
  displayName(a)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("")

const SettingsAccountsPage = () => {
  const queryClient = useQueryClient()
  const [target, setTarget] = useState<Account | null>(null)
  const [confirmEmail, setConfirmEmail] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["mystore-accounts"],
    queryFn: () =>
      sdk.client.fetch<{ accounts: Account[] }>("/admin/mystore/accounts"),
  })
  const accounts = data?.accounts ?? []

  const deleteMutation = useMutation({
    mutationFn: (account: Account) =>
      sdk.client.fetch<{ self: boolean; deleted_store_ids: string[] }>(
        `/admin/mystore/accounts/${account.is_current ? "me" : account.id}`,
        { method: "DELETE", body: { confirm_email: confirmEmail.trim() } }
      ),
    onSuccess: async (res) => {
      if (res.self) {
        try {
          window.localStorage.removeItem("myshop_active_store_id")
        } catch {
          /* ignore */
        }
        await fetch("/auth/session", {
          method: "DELETE",
          credentials: "include",
        }).catch(() => {})
        window.location.assign("/app/login")
        return
      }
      toast.success(
        `Conta eliminada com ${res.deleted_store_ids.length} loja(s).`
      )
      setTarget(null)
      setConfirmEmail("")
      queryClient.invalidateQueries({ queryKey: ["mystore-accounts"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível eliminar a conta.")
    },
  })

  const canDelete =
    !!target &&
    confirmEmail.trim().toLowerCase() === target.email.toLowerCase()

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Contas"
        subtitle="Contas com acesso ao painel. Cada conta só vê as lojas que criou."
      />

      <ResourceCard
        title="Contas do painel"
        description="Eliminar uma conta apaga também todas as lojas dela, de forma definitiva."
        noPadding
      >
        {isLoading ? (
          <p className="px-5 py-6 text-[13px] text-[var(--fg-subtle)]">
            A carregar contas…
          </p>
        ) : accounts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
            <Users className="h-5 w-5 text-[var(--fg-muted)]" />
            <p className="text-[13px] text-[var(--fg-subtle)]">
              Ainda não há contas.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-base)]">
            {accounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-4 px-5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--myshop-surface-subtle)] text-[11px] font-medium text-[var(--fg-base)]">
                    {initials(account)}
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate text-[13.5px] font-medium text-[var(--fg-base)]">
                      {displayName(account)}
                      {account.is_current && (
                        <StatusBadge tone="blue">Tu</StatusBadge>
                      )}
                    </p>
                    <p className="truncate text-[12.5px] text-[var(--fg-subtle)]">
                      {account.email} ·{" "}
                      {account.store_count === 1
                        ? "1 loja"
                        : `${account.store_count} lojas`}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="text-[var(--myshop-danger)] hover:bg-[var(--myshop-danger-subtle)]"
                  onClick={() => {
                    setTarget(account)
                    setConfirmEmail("")
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {account.is_current ? "Eliminar a minha conta" : "Eliminar"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </ResourceCard>

      <Dialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) {
            setTarget(null)
            setConfirmEmail("")
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {target?.is_current ? "Eliminar a tua conta?" : "Eliminar conta?"}
            </DialogTitle>
            <DialogDescription>
              Isto apaga {target ? displayName(target) : "a conta"} e{" "}
              {target?.store_count === 1
                ? "a sua loja"
                : `as suas ${target?.store_count ?? 0} lojas`}{" "}
              (temas, domínios, publicações e acessos). Não dá para desfazer.
              {target?.is_current &&
                " A sessão termina e, se voltares a criar conta, começas com zero lojas."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <div className="flex items-start gap-2 rounded-[10px] bg-[var(--myshop-danger-subtle)] px-3 py-2 text-[12.5px] text-[var(--myshop-danger)]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Os pedidos e clientes do Medusa não são apagados.
            </div>
            <Label htmlFor="confirm-account-email">
              Escreve <span className="font-medium">{target?.email}</span> para
              confirmar
            </Label>
            <Input
              id="confirm-account-email"
              autoComplete="off"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              placeholder={target?.email}
            />
          </div>
          <DialogFooter>
            <Button
              variant="secondary"
              disabled={deleteMutation.isPending}
              onClick={() => setTarget(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={!canDelete}
              loading={deleteMutation.isPending}
              onClick={() => target && deleteMutation.mutate(target)}
            >
              Eliminar definitivamente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Contas",
})

export default SettingsAccountsPage
