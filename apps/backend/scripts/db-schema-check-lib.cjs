const fs = require("node:fs")
const path = require("node:path")

function parseDotEnv(content) {
  const result = {}
  if (typeof content !== "string" || !content) {
    return result
  }

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) {
      continue
    }
    const clean = line.startsWith("export ") ? line.slice(7).trim() : line
    const eqIdx = clean.indexOf("=")
    if (eqIdx <= 0) {
      continue
    }
    const key = clean.slice(0, eqIdx).trim()
    if (!key) {
      continue
    }
    let val = clean.slice(eqIdx + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    } else {
      const commentIdx = val.indexOf(" #")
      if (commentIdx >= 0) {
        val = val.slice(0, commentIdx).trim()
      }
    }
    result[key] = val
  }

  return result
}

function loadBackendEnvFile(backendDir, targetEnv = process.env) {
  const candidates = [".env.development", ".env"]
  for (const filename of candidates) {
    const filePath = path.join(backendDir, filename)
    if (!fs.existsSync(filePath)) {
      continue
    }
    const parsed = parseDotEnv(fs.readFileSync(filePath, "utf8"))
    for (const [key, value] of Object.entries(parsed)) {
      if (targetEnv[key] === undefined) {
        targetEnv[key] = value
      }
    }
  }
  return targetEnv
}

/**
 * Evaluates whether the connected PostgreSQL database is missing Medusa 2.24+
 * schema columns/tables required by the currently installed Medusa packages.
 */
function evaluateMedusaSchemaReadiness({ existingTables, existingColumns }) {
  const tableSet = new Set(
    (existingTables || []).map((t) => String(t).toLowerCase())
  )
  const columnKeys = new Set(
    (existingColumns || []).map(
      (c) =>
        `${String(c.table_name).toLowerCase()}.${String(c.column_name).toLowerCase()}`
    )
  )
  const columnNames = new Set(
    (existingColumns || []).map((c) => String(c.column_name).toLowerCase())
  )

  if (!tableSet.has("product_product_option")) {
    return {
      needsMigration: true,
      reason: "Core product tables are missing (initial Medusa migrations pending).",
    }
  }

  if (!columnKeys.has("product_product_option.rank")) {
    return {
      needsMigration: true,
      reason:
        "Missing column product_product_option.rank (causes SQLSTATE 42809 ordered-set aggregate rank error).",
    }
  }

  if (
    tableSet.has("product_option_value") &&
    !columnKeys.has("product_option_value.rank")
  ) {
    return {
      needsMigration: true,
      reason: "Missing column product_option_value.rank (Medusa 2.24+ migration pending).",
    }
  }

  const hasPromotionTables =
    tableSet.has("promotion") ||
    tableSet.has("application_method") ||
    tableSet.has("promotion_application_method")

  if (hasPromotionTables && !columnNames.has("line_item_min_quantity")) {
    return {
      needsMigration: true,
      reason:
        "Missing column line_item_min_quantity on promotion tables (Medusa 2.24+ promotion migration pending).",
    }
  }

  return {
    needsMigration: false,
    reason: null,
  }
}

function shouldUseSsl(databaseUrl) {
  if (!databaseUrl) return false
  try {
    const parsed = new URL(databaseUrl)
    const hostname = parsed.hostname.toLowerCase()
    const sslmode = parsed.searchParams.get("sslmode")?.toLowerCase()
    if (sslmode === "disable") {
      return false
    }
    if (
      hostname.endsWith(".neon.tech") ||
      sslmode === "verify-full" ||
      sslmode === "verify-ca"
    ) {
      return { rejectUnauthorized: true }
    }
    if (sslmode && sslmode !== "disable") {
      return { rejectUnauthorized: false }
    }
  } catch {
    // Ignore invalid URL formatting
  }
  return false
}

module.exports = {
  evaluateMedusaSchemaReadiness,
  loadBackendEnvFile,
  parseDotEnv,
  shouldUseSsl,
}
