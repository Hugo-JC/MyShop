import test from "node:test"
import assert from "node:assert/strict"
import { HttpTypes } from "@medusajs/types"
import {
  pickQuickAddVariant,
  resolveCardImages,
} from "../product-card-helpers"

test("resolveCardImages selects primary and distinct secondary gallery image", () => {
  const res = resolveCardImages("https://cdn.example.com/a.jpg", [
    { url: "https://cdn.example.com/a.jpg" },
    { url: "https://cdn.example.com/b.jpg" },
  ])
  assert.equal(res.primaryImage, "https://cdn.example.com/a.jpg")
  assert.equal(res.secondaryImage, "https://cdn.example.com/b.jpg")
})

test("resolveCardImages falls back to first gallery image when thumbnail is null", () => {
  const res = resolveCardImages(null, [
    { url: "  " },
    { url: "https://cdn.example.com/first.jpg" },
    { url: "https://cdn.example.com/second.jpg" },
  ])
  assert.equal(res.primaryImage, "https://cdn.example.com/first.jpg")
  assert.equal(res.secondaryImage, "https://cdn.example.com/second.jpg")
})

test("pickQuickAddVariant prefers first in-stock variant over out-of-stock first variant", () => {
  const outOfStock = {
    id: "var_01",
    manage_inventory: true,
    allow_backorder: false,
    inventory_quantity: 0,
  } as HttpTypes.StoreProductVariant

  const inStock = {
    id: "var_02",
    manage_inventory: true,
    allow_backorder: false,
    inventory_quantity: 5,
  } as HttpTypes.StoreProductVariant

  const selected = pickQuickAddVariant([outOfStock, inStock])
  assert.equal(selected?.id, "var_02")
})

test("pickQuickAddVariant falls back to first variant when all are out of stock", () => {
  const first = {
    id: "var_01",
    manage_inventory: true,
    allow_backorder: false,
    inventory_quantity: 0,
  } as HttpTypes.StoreProductVariant

  const selected = pickQuickAddVariant([first])
  assert.equal(selected?.id, "var_01")
})
