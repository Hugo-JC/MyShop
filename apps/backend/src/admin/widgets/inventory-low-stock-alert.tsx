import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Boxes } from "../components/icons"
import { LowStockAlertBanner } from "../components/shared/low-stock-alert"
import { Button } from "../components/ui/button"
import { adminApi } from "../lib/admin-api"
import {
  LOW_STOCK_THRESHOLD,
  summarizeInventoryStock,
} from "../lib/inventory-alerts"
import { readActiveStoreId, subscribeActiveStoreChange } from "../lib/active-store"
import { sdk } from "../lib/client"

const InventoryLowStockAlertWidget = () => {
  const [activeStoreId, setActiveStoreId] = useState(() => readActiveStoreId())

  useEffect(
    () => subscribeActiveStoreChange((storeId) => setActiveStoreId(storeId)),
    []
  )

  const { data: storesData, isLoading: storesLoading } = useQuery({
    queryKey: ["mystore-admin-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: Array<{ id: string }> }>(
        "/admin/mystore/stores"
      ),
  })
  const stores = storesData?.stores ?? []
  const activeStore =
    stores.find((store) => store.id === activeStoreId) ?? stores[0]

  const { data: inventory = [], isLoading: inventoryLoading } = useQuery({
    queryKey: ["polaris-inventory", activeStore?.id],
    queryFn: () =>
      activeStore ? adminApi.listInventory(activeStore.id) : Promise.resolve([]),
    enabled: Boolean(activeStore?.id),
  })

  const summary = useMemo(
    () => summarizeInventoryStock(inventory, LOW_STOCK_THRESHOLD),
    [inventory]
  )

  if (storesLoading || inventoryLoading || summary.totalAlerts === 0) {
    return null
  }

  return (
    <LowStockAlertBanner
      summary={summary}
      showPreviewList
      actionSlot={
        <Button asChild variant="secondary" size="sm">
          <Link to="/products/catalog-studio">
            <Boxes className="h-3.5 w-3.5" />
            Gerir estoque
          </Link>
        </Button>
      }
    />
  )
}

export const config = defineWidgetConfig({
  zone: "inventory_item.list",
})

export default InventoryLowStockAlertWidget
