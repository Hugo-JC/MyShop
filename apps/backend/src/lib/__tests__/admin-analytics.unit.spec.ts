import { describe, expect, it } from "bun:test"
import { computeStoreAnalytics, neutralizeCsvCell } from "../admin-analytics"

describe("computeStoreAnalytics", () => {
  const fixedNow = new Date("2026-12-22T14:00:00.000Z")

  it("returns strictly zeroed flat series and empty breakdowns when there are no orders", () => {
    const result = computeStoreAnalytics({
      orders: [],
      range: "7d",
      currency: "AOA",
      now: fixedNow,
    })

    expect(result.has_data).toBe(false)
    expect(result.summary.gross_sales).toBe(0)
    expect(result.summary.discounts).toBe(0)
    expect(result.summary.refunds).toBe(0)
    expect(result.summary.net_sales).toBe(0)
    expect(result.summary.shipping).toBe(0)
    expect(result.summary.taxes).toBe(0)
    expect(result.summary.total_sales).toBe(0)
    expect(result.summary.avg_order_value).toBe(0)
    expect(result.summary.orders_count).toBe(0)
    expect(result.summary.payment_rate).toBe(0)
    expect(result.deltas.gross_sales_pct).toBeNull()
    expect(result.deltas.avg_order_value_pct).toBeNull()
    expect(result.deltas.orders_count_pct).toBeNull()
    expect(result.deltas.payment_rate_pts).toBeNull()
    expect(result.series.length).toBe(7)
    expect(result.series.every((p) => p.atual === 0 && p.anterior === 0)).toBe(true)
    expect(result.channels).toEqual([])
    expect(result.top_products).toEqual([])
  })

  it("computes real totals, excludes canceled orders from sales, and tracks real deltas", () => {
    const result = computeStoreAnalytics({
      range: "7d",
      currency: "AOA",
      now: fixedNow,
      channelNamesById: {
        sc_store_a: "Loja Aurora",
      },
      orders: [
        {
          id: "ord_1",
          status: "completed",
          payment_status: "captured",
          currency_code: "aoa",
          item_subtotal: 20000,
          discount_total: 2000,
          shipping_total: 1500,
          tax_total: 2520,
          total: 22020,
          sales_channel_id: "sc_store_a",
          created_at: "2026-12-22T10:00:00.000Z",
          items: [
            { product_id: "prod_1", title: "Camisa Linho", quantity: 2, unit_price: 10000, total: 20000 },
          ],
        },
        {
          id: "ord_2",
          status: "canceled",
          payment_status: "canceled",
          currency_code: "aoa",
          item_subtotal: 5000,
          total: 5000,
          sales_channel_id: "sc_store_a",
          created_at: "2026-12-21T10:00:00.000Z",
          items: [
            { product_id: "prod_2", title: "Bone Cancelado", quantity: 1, unit_price: 5000, total: 5000 },
          ],
        },
        {
          id: "ord_prev",
          status: "completed",
          payment_status: "captured",
          currency_code: "aoa",
          item_subtotal: 10000,
          discount_total: 0,
          shipping_total: 1000,
          tax_total: 1400,
          total: 12400,
          sales_channel_id: "sc_store_a",
          created_at: "2026-12-13T10:00:00.000Z",
          items: [
            { product_id: "prod_1", title: "Camisa Linho", quantity: 1, unit_price: 10000, total: 10000 },
          ],
        },
      ],
    })

    expect(result.has_data).toBe(true)
    expect(result.summary.gross_sales).toBe(20000)
    expect(result.summary.discounts).toBe(2000)
    expect(result.summary.refunds).toBe(5000)
    expect(result.summary.net_sales).toBe(18000)
    expect(result.summary.shipping).toBe(1500)
    expect(result.summary.taxes).toBe(2520)
    expect(result.summary.total_sales).toBe(22020)
    expect(result.summary.orders_count).toBe(2)
    expect(result.summary.valid_orders_count).toBe(1)
    expect(result.summary.canceled_orders_count).toBe(1)
    expect(result.summary.paid_orders_count).toBe(1)
    expect(result.summary.payment_rate).toBe(100)
    expect(result.deltas.gross_sales_pct).toBe(100)
    expect(result.channels).toEqual([
      {
        id: "sc_store_a",
        label: "Loja Aurora",
        detail: "Canal de vendas associado à loja",
        orders_count: 1,
        total: 22020,
      },
    ])
    expect(result.top_products).toEqual([
      { id: "prod_1", title: "Camisa Linho", units: 2, revenue: 20000 },
    ])
    const currentSeriesTotal = result.series.reduce((acc, p) => acc + p.atual, 0)
    expect(currentSeriesTotal).toBe(22020)
    const prevSeriesTotal = result.series.reduce((acc, p) => acc + p.anterior, 0)
    expect(prevSeriesTotal).toBe(12400)
  })

  it("ignores orders in other currencies while reporting available currencies", () => {
    const result = computeStoreAnalytics({
      range: "30d",
      currency: "EUR",
      now: fixedNow,
      orders: [
        {
          id: "ord_aoa",
          status: "completed",
          payment_status: "captured",
          currency_code: "aoa",
          total: 45000,
          created_at: "2026-12-20T12:00:00.000Z",
        },
      ],
    })

    expect(result.has_data).toBe(false)
    expect(result.available_currencies).toEqual(["AOA"])
    expect(result.summary.total_sales).toBe(0)
    expect(result.series.every((p) => p.atual === 0)).toBe(true)
  })

  it("classifies draft orders and whatsapp orders without hardcoded 82/18 ratios", () => {
    const result = computeStoreAnalytics({
      range: "today",
      currency: "AOA",
      now: fixedNow,
      orders: [
        {
          id: "ord_draft",
          status: "pending",
          payment_status: "awaiting",
          currency_code: "aoa",
          total: 10000,
          metadata: { origin: "draft_order" },
          created_at: "2026-12-22T12:00:00.000Z",
        },
        {
          id: "ord_wa",
          status: "completed",
          payment_status: "captured",
          currency_code: "aoa",
          total: 30000,
          metadata: { source: "whatsapp" },
          created_at: "2026-12-22T13:00:00.000Z",
        },
      ],
    })

    expect(result.channels.length).toBe(2)
    expect(result.channels[0].id).toBe("whatsapp")
    expect(result.channels[0].total).toBe(30000)
    expect(result.channels[1].id).toBe("draft_orders")
    expect(result.channels[1].total).toBe(10000)
  })

  it("neutralizes spreadsheet formula prefixes in CSV cells", () => {
    expect(neutralizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)")
    expect(neutralizeCsvCell("Vendas, bruto")).toBe('"Vendas, bruto"')
    expect(neutralizeCsvCell(12500)).toBe("12500")
  })
})
