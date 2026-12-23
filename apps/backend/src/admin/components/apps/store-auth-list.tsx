import {
  storeAccessLabel,
  type McpStoreRow,
} from "../../lib/mcp-apps"
import { Switch } from "../ui/switch"

type StoreAuthListProps = {
  stores: McpStoreRow[]
  updatingStoreId: string | null
  onToggle: (storeId: string, enabled: boolean) => void
}

export default function StoreAuthList({
  stores,
  updatingStoreId,
  onToggle,
}: StoreAuthListProps) {
  if (stores.length === 0) {
    return (
      <p className="text-[12px] leading-relaxed text-[var(--fg-muted)]">
        Ainda não há lojas nesta conta.
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-1">
      {stores.map((store) => {
        const enabled = store.authorization.enabled
        const pending = updatingStoreId === store.id
        return (
          <li key={store.id} className="flex items-center gap-3 py-1.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-[var(--myshop-text-strong)]">
                {store.name}
              </p>
              <p className="truncate text-[12px] text-[var(--fg-muted)]">
                {storeAccessLabel(store.authorization)}
              </p>
            </div>
            <Switch
              checked={enabled}
              disabled={pending}
              onCheckedChange={(checked) => onToggle(store.id, checked)}
              aria-label={`${enabled ? "Retirar" : "Autorizar"} ${store.name} no MCP`}
            />
          </li>
        )
      })}
    </ul>
  )
}
