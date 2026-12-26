import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, AdminProduct } from "@medusajs/framework/types"
import { useEffect, useState } from "react"
import { Store } from "../components/icons"
import { Button } from "../components/ui/button"
import { sdk } from "../lib/client"

type StoreRow = { id: string; name: string; slug: string; sells_product: boolean }
type Assignment = { stores: StoreRow[]; shared_with_other_channels: boolean }

/** Shows which of your stores sells this product and lets you move it. */
const ProductStoreAssignmentWidget = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [target, setTarget] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")

  useEffect(() => {
    let alive = true
    sdk.client
      .fetch<Assignment>(`/admin/mystore/products/${data.id}/store`)
      .then((value) => alive && setAssignment(value))
      .catch(() => alive && setAssignment(null))
    return () => {
      alive = false
    }
  }, [data.id])

  if (!assignment) return null

  const current = assignment.stores.filter((s) => s.sells_product)
  const others = assignment.stores.filter((s) => !s.sells_product || current.length > 1)

  const move = async () => {
    if (!target) return
    setBusy(true)
    setMessage("")
    try {
      await sdk.client.fetch(`/admin/mystore/products/${data.id}/store`, {
        method: "POST",
        body: { target_store_id: target },
      })
      setMessage("Produto movido. A abrir a lista de produtos…")
      window.setTimeout(() => window.location.assign("/app/products"), 700)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível mover o produto.")
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[var(--bg-base)] px-5 py-3.5 shadow-[var(--elevation-card-rest)]">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--bg-subtle)] text-[var(--fg-subtle)]">
          <Store className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[13.5px] font-medium text-[var(--fg-base)]">
            {current.length
              ? `À venda em ${current.map((s) => s.name).join(", ")}`
              : "Este produto não está em nenhuma das suas lojas"}
          </p>
          <p className="text-[12.5px] text-[var(--fg-subtle)]">
            {message ||
              "Cada produto aparece apenas na montra da loja a que pertence."}
          </p>
        </div>
      </div>
      {others.length > 0 && (
        <div className="flex items-center gap-2">
          <select
            aria-label="Mover para a loja"
            className="h-8 rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-field)] px-2.5 text-[13px] text-[var(--fg-base)]"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            disabled={busy}
          >
            <option value="">Mover para…</option>
            {others.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={move} disabled={!target || busy}>
            Mover
          </Button>
        </div>
      )}
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.before",
})

export default ProductStoreAssignmentWidget
