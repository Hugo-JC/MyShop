import type { InventoryRow } from "./types"

export const LOW_STOCK_THRESHOLD = 5

export type StockLevel = "out_of_stock" | "low_stock" | "in_stock"

export function getStockLevel(
  quantity: number,
  threshold: number = LOW_STOCK_THRESHOLD
): StockLevel {
  if (quantity <= 0) {
    return "out_of_stock"
  }
  if (quantity < threshold) {
    return "low_stock"
  }
  return "in_stock"
}

export function isLowStock(
  quantity: number,
  threshold: number = LOW_STOCK_THRESHOLD
): boolean {
  return quantity < threshold
}

export interface LowStockSummary {
  outOfStockItems: InventoryRow[]
  lowStockItems: InventoryRow[]
  alertItems: InventoryRow[]
  inStockItems: InventoryRow[]
  totalAlerts: number
}

export function summarizeInventoryStock(
  items: InventoryRow[],
  threshold: number = LOW_STOCK_THRESHOLD,
  getQuantity: (item: InventoryRow) => number = (item) => item.available
): LowStockSummary {
  const outOfStockItems: InventoryRow[] = []
  const lowStockItems: InventoryRow[] = []
  const inStockItems: InventoryRow[] = []

  for (const item of items) {
    const level = getStockLevel(getQuantity(item), threshold)
    if (level === "out_of_stock") {
      outOfStockItems.push(item)
    } else if (level === "low_stock") {
      lowStockItems.push(item)
    } else {
      inStockItems.push(item)
    }
  }

  const alertItems = [...outOfStockItems, ...lowStockItems]

  return {
    outOfStockItems,
    lowStockItems,
    alertItems,
    inStockItems,
    totalAlerts: alertItems.length,
  }
}
