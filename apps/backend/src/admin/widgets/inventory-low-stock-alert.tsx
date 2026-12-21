import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { Link } from "react-router-dom"
import { Boxes } from "../components/icons"
import { LowStockAlertBanner } from "../components/shared/low-stock-alert"
import { Button } from "../components/ui/button"
import { adminApi } from "../lib/admin-api"
import {
  LOW_STOCK_THRESHOLD,
  summarizeInventoryStock,
} from "../lib/inventory-alerts"

const InventoryLowStockAlertWidget = () => {
  const { data: inventory = [] } = useQuery({
    queryKey: ["polaris-inventory"],
    queryFn: () => adminApi.listInventory(),
  })

  const summary = useMemo(
    () => summarizeInventoryStock(inventory, LOW_STOCK_THRESHOLD),
    [inventory]
  )

  if (summary.totalAlerts === 0) {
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
