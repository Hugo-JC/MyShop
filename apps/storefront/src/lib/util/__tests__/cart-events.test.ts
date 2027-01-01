import test from "node:test"
import assert from "node:assert/strict"
import {
  computeSafeCartCount,
  formatCartCountLabel,
  resolveCartFeedback,
  sortCartItemsNewestFirst,
} from "../cart-events"

test("computeSafeCartCount clamps negative totals at zero and supports negative deltas", () => {
  assert.equal(computeSafeCartCount(3, -1), 2)
  assert.equal(computeSafeCartCount(1, -5), 0)
  assert.equal(computeSafeCartCount(2, 1), 3)
  assert.equal(computeSafeCartCount(Number.NaN, 2), 2)
})

test("resolveCartFeedback distinguishes add, remove, update, and no-op", () => {
  assert.equal(resolveCartFeedback({ prevTotal: 1, nextTotal: 2 }), "add")
  assert.equal(resolveCartFeedback({ prevTotal: 3, nextTotal: 1 }), "remove")
  assert.equal(
    resolveCartFeedback({ prevTotal: 2, nextTotal: 2, explicitAction: "update" }),
    "update"
  )
  assert.equal(resolveCartFeedback({ prevTotal: 2, nextTotal: 2 }), "none")
})

test("sortCartItemsNewestFirst sorts newest first without mutating the source array", () => {
  const source = [
    { id: "line_1", created_at: "2027-01-01T10:00:00Z" },
    { id: "line_3", created_at: "2027-01-01T12:00:00Z" },
    { id: "line_2", created_at: "2027-01-01T11:00:00Z" },
  ]
  const sorted = sortCartItemsNewestFirst(source)

  assert.deepEqual(
    sorted.map((item) => item.id),
    ["line_3", "line_2", "line_1"]
  )
  assert.deepEqual(
    source.map((item) => item.id),
    ["line_1", "line_3", "line_2"]
  )
})

test("sortCartItemsNewestFirst handles tie-breaks and empty input", () => {
  assert.deepEqual(sortCartItemsNewestFirst([]), [])
  assert.deepEqual(sortCartItemsNewestFirst(undefined), [])

  const tied = [
    { id: "b", created_at: "2027-01-01T10:00:00Z" },
    { id: "a", created_at: "2027-01-01T10:00:00Z" },
  ]
  assert.deepEqual(
    sortCartItemsNewestFirst(tied).map((item) => item.id),
    ["a", "b"]
  )
})

test("formatCartCountLabel uses Portuguese singular and plural forms", () => {
  assert.equal(formatCartCountLabel(0), "0 itens")
  assert.equal(formatCartCountLabel(1), "1 item")
  assert.equal(formatCartCountLabel(4), "4 itens")
  assert.equal(formatCartCountLabel(-2), "0 itens")
})
