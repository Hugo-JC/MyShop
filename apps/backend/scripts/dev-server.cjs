const { spawn, spawnSync } = require("node:child_process")
const { createRequire } = require("node:module")
const fs = require("node:fs")
const http = require("node:http")
const net = require("node:net")
const path = require("node:path")
const { loadBackendEnvFile } = require("./db-schema-check-lib.cjs")

const backendDir = path.resolve(__dirname, "..")
const adminDistDir = path.join(backendDir, ".medusa", "admin")
const adminIndexHtml = path.join(adminDistDir, "index.html")

loadBackendEnvFile(backendDir)

function resolveAppPort() {
  const candidates = [
    process.env.MEDUSA_DEV_PORT,
    process.env.DEFAULT_APP_PORT,
    process.env.APP_PORT,
  ]
  for (const raw of candidates) {
    const parsed = Number.parseInt(String(raw || "").trim(), 10)
    if (Number.isFinite(parsed) && parsed > 0 && parsed < 65536) {
      return parsed
    }
  }
  return 3000
}

function resolveDatabaseTarget() {
  const dbUrl = process.env.DATABASE_URL?.trim()
  if (dbUrl) {
    try {
      const parsed = new URL(dbUrl)
      if (parsed.hostname) {
        return {
          host: parsed.hostname,
          port: Number.parseInt(parsed.port || "5432", 10) || 5432,
        }
      }
    } catch {
      return null
    }
  }
  const pgHost = process.env.PGHOST?.trim()
  const pgDatabase = process.env.PGDATABASE?.trim()
  if (pgHost && pgDatabase) {
    return {
      host: pgHost,
      port: Number.parseInt(process.env.PGPORT || "5432", 10) || 5432,
    }
  }
  return null
}

function checkTcpReachable(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: timeoutMs })
    let settled = false
    const finish = (ok) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(ok)
    }
    socket.on("connect", () => finish(true))
    socket.on("timeout", () => finish(false))
    socket.on("error", () => finish(false))
  })
}

function resolveMedusaCliEntry() {
  const req = createRequire(path.join(backendDir, "package.json"))
  const cliPkgPath = req.resolve("@medusajs/cli/package.json")
  const cliPkg = require(cliPkgPath)
  const binRel =
    typeof cliPkg.bin === "string"
      ? cliPkg.bin
      : cliPkg.bin && cliPkg.bin.medusa
        ? cliPkg.bin.medusa
        : null
  if (!binRel) {
    throw new Error("Could not resolve @medusajs/cli binary path")
  }
  return path.resolve(path.dirname(cliPkgPath), binRel)
}

function startFullMedusaBackend(port) {
  const ensureRes = spawnSync(
    process.execPath,
    [path.join(__dirname, "ensure-db-schema.cjs")],
    {
      cwd: backendDir,
      stdio: "inherit",
      env: process.env,
    }
  )
  if (typeof ensureRes.status === "number" && ensureRes.status !== 0) {
    process.exit(ensureRes.status)
  }

  const cliEntry = resolveMedusaCliEntry()
  const child = spawn(
    process.execPath,
    [cliEntry, "develop", "-p", String(port), "-H", "0.0.0.0"],
    {
      cwd: backendDir,
      stdio: "inherit",
      env: { ...process.env, PORT: String(port) },
    }
  )

  const forwardSignal = (signal) => {
    if (!child.killed) {
      child.kill(signal)
    }
  }
  process.on("SIGINT", () => forwardSignal("SIGINT"))
  process.on("SIGTERM", () => forwardSignal("SIGTERM"))
  child.on("exit", (code) => {
    process.exit(typeof code === "number" ? code : 0)
  })
}

function ensureAdminBundleBuilt() {
  if (fs.existsSync(adminIndexHtml)) {
    return
  }
  console.log(
    "[MyShop Admin Preview] Compiled admin bundle not found. Building admin assets..."
  )
  const cliEntry = resolveMedusaCliEntry()
  const res = spawnSync(
    process.execPath,
    [cliEntry, "build", "--admin-only", "--no-lint"],
    {
      cwd: backendDir,
      stdio: "inherit",
      env: process.env,
    }
  )
  if (res.status !== 0) {
    throw new Error(
      `Admin build failed with exit code ${res.status ?? "unknown"}`
    )
  }
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8",
}

const SANDBOX_USER = {
  id: "usr_sandbox",
  email: "admin@myshop.ao",
  first_name: "Admin",
  last_name: "MyShop",
  avatar_url: null,
  metadata: { preview_sandbox: true },
  created_at: "2026-01-01T09:00:00.000Z",
  updated_at: "2026-01-01T09:00:00.000Z",
}

const SANDBOX_STORE = {
  id: "store_sandbox",
  name: "MyShop Angola",
  default_sales_channel_id: "sc_sandbox",
  default_region_id: "reg_sandbox",
  default_location_id: "sloc_sandbox",
  supported_currencies: [
    {
      currency_code: "aoa",
      is_default: true,
      currency: {
        code: "aoa",
        symbol: "Kz",
        symbol_native: "Kz",
        name: "Angolan Kwanza",
        decimal_digits: 2,
      },
    },
  ],
  metadata: { preview_sandbox: true },
  created_at: "2026-01-01T09:00:00.000Z",
  updated_at: "2026-01-01T09:00:00.000Z",
}

const EMPTY_LIST_KEYS = {
  "/admin/notifications": "notifications",
  "/admin/collections": "collections",
  "/admin/product-categories": "product_categories",
  "/admin/product-types": "product_types",
  "/admin/product-tags": "product_tags",
  "/admin/inventory-items": "inventory_items",
  "/admin/stock-locations": "stock_locations",
  "/admin/shipping-profiles": "shipping_profiles",
  "/admin/shipping-options": "shipping_options",
  "/admin/tax-regions": "tax_regions",
  "/admin/api-keys": "api_keys",
  "/admin/campaigns": "campaigns",
  "/admin/return-reasons": "return_reasons",
  "/admin/refund-reasons": "refund_reasons",
  "/admin/reservations": "reservations",
  "/admin/workflows-executions": "workflows_executions",
  "/admin/customer-groups": "customer_groups",
}

const SANDBOX_FALLBACK_PREFIXES = [
  "/admin/mystore/",
  "/admin/orders",
  "/admin/draft-orders",
  "/admin/products",
  "/admin/customers",
  "/admin/promotions",
  "/admin/regions",
  "/admin/sales-channels",
  "/admin/price-lists",
]

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
  })
  res.end(body)
}

function handleApiPreview(req, res, pathname) {
  if (pathname === "/health") {
    sendJson(res, 200, { ok: true, mode: "admin-sandbox-preview" })
    return true
  }

  if (pathname === "/auth/user/emailpass" && req.method === "POST") {
    sendJson(res, 200, { token: "sandbox-preview-token" })
    return true
  }

  if (pathname === "/auth/session") {
    if (req.method === "DELETE") {
      sendJson(res, 200, { success: true })
      return true
    }
    sendJson(res, 200, { user: SANDBOX_USER })
    return true
  }

  if (pathname === "/admin/users/me") {
    sendJson(res, 200, { user: SANDBOX_USER })
    return true
  }

  if (pathname === "/admin/users") {
    sendJson(res, 200, { users: [SANDBOX_USER], count: 1, offset: 0, limit: 20 })
    return true
  }

  if (pathname === "/admin/feature-flags") {
    sendJson(res, 200, { feature_flags: {} })
    return true
  }

  if (pathname === "/admin/stores") {
    sendJson(res, 200, {
      stores: [SANDBOX_STORE],
      count: 1,
      offset: 0,
      limit: 20,
    })
    return true
  }

  if (pathname === "/admin/currencies") {
    sendJson(res, 200, {
      currencies: [SANDBOX_STORE.supported_currencies[0].currency],
      count: 1,
      offset: 0,
      limit: 20,
    })
    return true
  }

  if (pathname === "/admin/locales") {
    sendJson(res, 200, {
      locales: [{ code: "pt-PT", name: "Português" }],
      count: 1,
    })
    return true
  }

  if (SANDBOX_FALLBACK_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    sendJson(res, 503, {
      type: "service_unavailable",
      message:
        "DATABASE_URL is not configured; using local browser sandbox data.",
    })
    return true
  }

  const listKey = EMPTY_LIST_KEYS[pathname]
  if (listKey) {
    sendJson(res, 200, { [listKey]: [], count: 0, offset: 0, limit: 20 })
    return true
  }

  if (pathname.startsWith("/admin/") || pathname.startsWith("/auth/")) {
    sendJson(res, 503, {
      type: "service_unavailable",
      message: "DATABASE_URL is not configured in preview mode.",
    })
    return true
  }

  return false
}

function serveStaticFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase()
  const contentType = MIME_TYPES[ext] || "application/octet-stream"
  const isImmutable =
    filePath.includes(`${path.sep}assets${path.sep}`) && ext !== ".html"

  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": isImmutable
      ? "public, max-age=31536000, immutable"
      : "no-cache",
  })
  fs.createReadStream(filePath).pipe(res)
}

function startAdminPreviewServer(port) {
  ensureAdminBundleBuilt()

  const server = http.createServer((req, res) => {
    const rawUrl = req.url || "/"
    let pathname = "/"
    try {
      pathname = decodeURIComponent(
        new URL(rawUrl, `http://localhost:${port}`).pathname
      )
    } catch {
      res.writeHead(400)
      res.end("Bad Request")
      return
    }

    if (handleApiPreview(req, res, pathname)) {
      return
    }

    if (pathname === "/" || pathname === "") {
      res.writeHead(302, { Location: "/app/myshop-hub" })
      res.end()
      return
    }

    if (pathname === "/app" || pathname === "/app/") {
      serveStaticFile(res, adminIndexHtml)
      return
    }

    if (pathname.startsWith("/app/")) {
      const relative = pathname.slice("/app/".length)
      const resolved = path.resolve(adminDistDir, relative)
      if (
        resolved.startsWith(adminDistDir + path.sep) &&
        fs.existsSync(resolved) &&
        fs.statSync(resolved).isFile()
      ) {
        serveStaticFile(res, resolved)
        return
      }
      serveStaticFile(res, adminIndexHtml)
      return
    }

    res.writeHead(302, { Location: `/app${pathname}` })
    res.end()
  })

  server.listen(port, "0.0.0.0", () => {
    console.log(
      `[MyShop Admin Preview] DATABASE_URL not set. Serving compiled Medusa Admin (Polaris Sandbox mode) at http://0.0.0.0:${port}/app/myshop-hub`
    )
  })

  const shutdown = () => {
    server.close(() => process.exit(0))
  }
  process.on("SIGINT", shutdown)
  process.on("SIGTERM", shutdown)
}

async function main() {
  const port = resolveAppPort()
  const dbTarget = resolveDatabaseTarget()
  if (dbTarget) {
    const reachable = await checkTcpReachable(dbTarget.host, dbTarget.port)
    if (reachable) {
      startFullMedusaBackend(port)
      return
    }
    console.warn(
      `[MyShop Admin Preview] PostgreSQL is not reachable at ${dbTarget.host}:${dbTarget.port}. Falling back to compiled Medusa Admin (Polaris Sandbox mode).`
    )
  }
  startAdminPreviewServer(port)
}

main().catch((err) => {
  console.error("[MyShop Dev Server] Failed to start:", err)
  process.exit(1)
})
