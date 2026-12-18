const { spawnSync } = require("node:child_process")
const { createRequire } = require("node:module")
const path = require("node:path")
const {
  evaluateMedusaSchemaReadiness,
  loadBackendEnvFile,
  shouldUseSsl,
} = require("./db-schema-check-lib.cjs")

const backendDir = path.resolve(__dirname, "..")
const workspaceRootDir = path.resolve(backendDir, "..", "..")

function resolveModuleFromWorkspace(moduleId) {
  const roots = [backendDir, workspaceRootDir]
  for (const root of roots) {
    try {
      const req = createRequire(path.join(root, "package.json"))
      return req.resolve(moduleId)
    } catch {
      // Try next resolution anchor
    }
  }

  for (const anchorPkg of [
    "@medusajs/framework/package.json",
    "@medusajs/medusa/package.json",
    "@mikro-orm/postgresql/package.json",
  ]) {
    for (const root of roots) {
      try {
        const rootReq = createRequire(path.join(root, "package.json"))
        const anchorPath = rootReq.resolve(anchorPkg)
        const anchorReq = createRequire(anchorPath)
        return anchorReq.resolve(moduleId)
      } catch {
        // Continue trying fallback anchors
      }
    }
  }

  return null
}

function resolveMedusaCliEntry() {
  try {
    const backendReq = createRequire(path.join(backendDir, "package.json"))
    const cliPkgPath = backendReq.resolve("@medusajs/cli/package.json")
    const cliPkg = require(cliPkgPath)
    const binRel =
      typeof cliPkg.bin === "string"
        ? cliPkg.bin
        : cliPkg.bin && cliPkg.bin.medusa
          ? cliPkg.bin.medusa
          : null
    if (binRel) {
      return path.resolve(path.dirname(cliPkgPath), binRel)
    }
  } catch {
    // Fallback handled by caller
  }
  return null
}

function runMedusaDbMigrate() {
  const cliEntry = resolveMedusaCliEntry()
  if (cliEntry) {
    const res = spawnSync(process.execPath, [cliEntry, "db:migrate"], {
      cwd: backendDir,
      stdio: "inherit",
      env: process.env,
    })
    return typeof res.status === "number" ? res.status : 1
  }

  const res = spawnSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["medusa", "db:migrate"],
    {
      cwd: backendDir,
      stdio: "inherit",
      env: process.env,
      shell: process.platform === "win32",
    }
  )
  return typeof res.status === "number" ? res.status : 1
}

async function main() {
  loadBackendEnvFile(backendDir)

  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl) {
    return 0
  }

  const pgPath = resolveModuleFromWorkspace("pg")
  if (!pgPath) {
    console.warn(
      "[MyShop DB Guard] Could not resolve pg driver; skipping pre-dev schema check."
    )
    return 0
  }

  const { Client } = require(pgPath)
  const ssl = shouldUseSsl(databaseUrl)
  const client = new Client({
    connectionString: databaseUrl,
    ...(ssl ? { ssl } : {}),
    connectionTimeoutMillis: 5000,
  })

  try {
    await client.connect()
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.warn(
      `[MyShop DB Guard] Database connection check skipped (${msg}).`
    )
    return 0
  }

  let verdict
  try {
    const tablesRes = await client.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name IN (
           'product_product_option',
           'product_option_value',
           'promotion',
           'application_method',
           'promotion_application_method'
         )`
    )
    const columnsRes = await client.query(
      `SELECT table_name, column_name
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND (
           (table_name IN ('product_product_option', 'product_option_value') AND column_name = 'rank')
           OR column_name = 'line_item_min_quantity'
         )`
    )

    verdict = evaluateMedusaSchemaReadiness({
      existingTables: tablesRes.rows.map((r) => r.table_name),
      existingColumns: columnsRes.rows,
    })
  } finally {
    await client.end().catch(() => undefined)
  }

  if (!verdict.needsMigration) {
    return 0
  }

  console.log(
    `[MyShop DB Guard] Pending Medusa migration detected: ${verdict.reason}`
  )
  console.log('[MyShop DB Guard] Running "medusa db:migrate" automatically...')

  const migrateExit = runMedusaDbMigrate()
  if (migrateExit !== 0) {
    console.error(
      `[MyShop DB Guard] "medusa db:migrate" failed with exit code ${migrateExit}. Fix the database issue before starting the backend.`
    )
    return migrateExit
  }

  console.log("[MyShop DB Guard] Database schema is now up to date.")
  return 0
}

main()
  .then((code) => {
    process.exit(code)
  })
  .catch((err) => {
    console.error("[MyShop DB Guard] Unexpected error:", err)
    process.exit(1)
  })
