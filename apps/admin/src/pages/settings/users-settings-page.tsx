import { useQuery } from "@tanstack/react-query"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { adminApi } from "@/lib/sdk"
import { formatShortDate } from "@/lib/utils"

export function UsersSettingsPage() {
  const { data: users = [] } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => adminApi.listUsers(),
  })

  return (
    <ResourceCard
      title="Equipa e permissões"
      description="Operadores com acesso ao painel administrativo da loja."
      noPadding
    >
      <div className="divide-y divide-border-subtle">
        {users.map((u) => {
          const name =
            [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email
          return (
            <div
              key={u.id}
              className="flex items-center justify-between gap-4 px-4 py-3"
            >
              <div>
                <p className="font-medium text-fg-base">{name}</p>
                <p className="text-[12px] text-fg-subtle">{u.email}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-fg-muted hidden sm:inline">
                  Desde {formatShortDate(u.created_at)}
                </span>
                <StatusBadge
                  status="active"
                  label={u.role === "admin" ? "Administrador" : "Operador"}
                />
              </div>
            </div>
          )
        })}
      </div>
    </ResourceCard>
  )
}
