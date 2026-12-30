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

function runMedusaDbMigrate(migrationUrl) {
  const migrateEnv = migrationUrl
    ? { ...process.env, DATABASE_URL: migrationUrl }
    : process.env
  const cliEntry = resolveMedusaCliEntry()
  if (cliEntry) {
    const res = spawnSync(process.execPath, [cliEntry, "db:migrate"], {
      cwd: backendDir,
      stdio: "inherit",
      env: migrateEnv,
    })
    return typeof res.status === "number" ? res.status : 1
  }

  const res = spawnSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["medusa", "db:migrate"],
    {
      cwd: backendDir,
      stdio: "inherit",
      env: migrateEnv,
      shell: process.platform === "win32",
    }
  )
  return typeof res.status === "number" ? res.status : 1
}

function runMedusaSearchReindex() {
  const cliEntry = resolveMedusaCliEntry()
  const args = ["exec", "./src/scripts/reindex-search.ts"]
  if (cliEntry) {
    const res = spawnSync(process.execPath, [cliEntry, ...args], {
      cwd: backendDir,
      stdio: "inherit",
      env: process.env,
    })
    return typeof res.status === "number" ? res.status : 1
  }

  const res = spawnSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["medusa", ...args],
    {
      cwd: backendDir,
      stdio: "inherit",
      env: process.env,
      shell: process.platform === "win32",
    }
  )
  return typeof res.status === "number" ? res.status : 1
}

/**
 * Active search index versions whose physical index is missing from the
 * postgres search provider. Seeding fails on these at boot with
 * "The postgres search provider has no index <name>".
 */
async function findBrokenSearchIndexes(client) {
  const tablesRes = await client.query(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name IN (
         'search_index',
         'search_index_version',
         'search_postgres_index'
       )`
  )
  if (tablesRes.rows.length < 3) {
    return []
  }

  const res = await client.query(
    `SELECT i.name, v.physical_name
     FROM search_index i
     JOIN search_index_version v
       ON v.search_index_id = i.id
      AND v.version = i.active_version
     WHERE i.deleted_at IS NULL
       AND v.deleted_at IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM search_postgres_index p WHERE p.name = v.physical_name
       )`
  )
  return res.rows
}

async function main() {
  loadBackendEnvFile(backendDir)

  const databaseUrl =
    process.env.DIRECT_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim()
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
  let brokenSearchIndexes = []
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
    brokenSearchIndexes = await findBrokenSearchIndexes(client)
  } finally {
    await client.end().catch(() => undefined)
  }

  if (verdict.needsMigration) {
    console.log(
      `[MyShop DB Guard] Pending Medusa migration detected: ${verdict.reason}`
    )
    console.log('[MyShop DB Guard] Running "medusa db:migrate" automatically...')

    const migrateExit = runMedusaDbMigrate(databaseUrl)
    if (migrateExit !== 0) {
      console.error(
        `[MyShop DB Guard] "medusa db:migrate" failed with exit code ${migrateExit}. Fix the database issue before starting the backend.`
      )
      return migrateExit
    }

    console.log("[MyShop DB Guard] Database schema is now up to date.")
  }

  if (brokenSearchIndexes.length > 0) {
    const names = brokenSearchIndexes
      .map((row) => `${row.name} (${row.physical_name})`)
      .join(", ")
    console.log(
      `[MyShop DB Guard] Search index out of sync with its provider: ${names}`
    )
    console.log(
      '[MyShop DB Guard] Rebuilding the search index automatically...'
    )

    const reindexExit = runMedusaSearchReindex()
    if (reindexExit !== 0) {
      console.warn(
        `[MyShop DB Guard] Search reindex failed with exit code ${reindexExit}. Run "pnpm --filter @dtc/backend run search:reindex" manually.`
      )
    } else {
      console.log("[MyShop DB Guard] Search index rebuilt.")
    }
  }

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
