import assert from "node:assert/strict"
import { createRequire } from "node:module"
import path from "node:path"
import test from "node:test"

const require = createRequire(import.meta.url)
const {
  evaluateMedusaSchemaReadiness,
  parseDotEnv,
  shouldUseSsl,
} = require(path.resolve(__dirname, "../../../scripts/db-schema-check-lib.cjs"))

test("parseDotEnv parses quoted values, comments, and export prefixes", () => {
  const parsed = parseDotEnv(`
    # comment
    DATABASE_URL="postgres://postgres:secret@localhost:5432/myshop"
    export REDIS_SUPPORTS_LUA='false'
    STORE_CORS=http://localhost:3000 # inline comment
  `)

  assert.equal(
    parsed.DATABASE_URL,
    "postgres://postgres:secret@localhost:5432/myshop"
  )
  assert.equal(parsed.REDIS_SUPPORTS_LUA, "false")
  assert.equal(parsed.STORE_CORS, "http://localhost:3000")
})

test("evaluateMedusaSchemaReadiness detects missing product rank and promotion columns", () => {
  const missingCore = evaluateMedusaSchemaReadiness({
    existingTables: [],
    existingColumns: [],
  })
  assert.equal(missingCore.needsMigration, true)

  const missingOptionRank = evaluateMedusaSchemaReadiness({
    existingTables: ["product_product_option", "product_option_value", "promotion"],
    existingColumns: [
      { table_name: "promotion_application_method", column_name: "line_item_min_quantity" },
    ],
  })
  assert.equal(missingOptionRank.needsMigration, true)
  assert.match(missingOptionRank.reason || "", /product_product_option\.rank/)

  const missingPromotionCol = evaluateMedusaSchemaReadiness({
    existingTables: ["product_product_option", "product_option_value", "promotion"],
    existingColumns: [
      { table_name: "product_product_option", column_name: "rank" },
      { table_name: "product_option_value", column_name: "rank" },
    ],
  })
  assert.equal(missingPromotionCol.needsMigration, true)
  assert.match(missingPromotionCol.reason || "", /line_item_min_quantity/)

  const ready = evaluateMedusaSchemaReadiness({
    existingTables: ["product_product_option", "product_option_value", "promotion"],
    existingColumns: [
      { table_name: "product_product_option", column_name: "rank" },
      { table_name: "product_option_value", column_name: "rank" },
      { table_name: "promotion_application_method", column_name: "line_item_min_quantity" },
    ],
  })
  assert.equal(ready.needsMigration, false)
  assert.equal(ready.reason, null)
})

test("shouldUseSsl detects sslmode query param cleanly", () => {
  assert.equal(shouldUseSsl("postgres://user:pass@localhost:5432/db"), false)
  assert.equal(
    shouldUseSsl("postgres://user:pass@localhost:5432/db?sslmode=disable"),
    false
  )
  assert.deepEqual(
    shouldUseSsl("postgres://user:pass@db.example.com:5432/db?sslmode=require"),
    { rejectUnauthorized: false }
  )
})
