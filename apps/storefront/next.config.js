const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

// Product images are served by the backend (/media, /static). When that
// backend runs on this machine, `next build && next start` must still be able
// to optimise them, so local IPs are allowed whenever the backend is local.
const BACKEND_IS_LOCAL = (() => {
  try {
    const host = new URL(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000").hostname
    return host === "localhost" || host === "127.0.0.1" || host === "::1"
  } catch {
    return false
  }
})()

function buildReportOnlyCsp() {
  const backendOrigin = (() => {
    try {
      const raw = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
      if (!raw) return null
      const url = new URL(raw)
      return `${url.protocol}//${url.host}`
    } catch {
      return null
    }
  })()

  const connectSources = ["'self'", "https:", "http://localhost:*"]
  if (backendOrigin && !connectSources.includes(backendOrigin)) {
    connectSources.push(backendOrigin)
  }

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:",
    "style-src 'self' 'unsafe-inline' https:",
    "img-src 'self' data: blob: https: http://localhost:*",
    "font-src 'self' data: https:",
    `connect-src ${connectSources.join(" ")}`,
    "frame-src 'self' https:",
    "media-src 'self' blob: https: http://localhost:*",
    "form-action 'self' https:",
  ].join("; ")
}

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  devIndicators: false,
  transpilePackages: ["@myshop/landing"],
  // O Turbopack não resolve os padrões exportados por @lobehub/icons/es/*/Mono|Color,
  // por isso apontamos os ícones usados no Estúdio de Temas para os ficheiros reais.
  turbopack: {
    resolveAlias: {
      "@lobehub/icons/es/Claude/Color":
        "./node_modules/@lobehub/icons/es/Claude/components/Color.mjs",
      "@lobehub/icons/es/Cursor/Mono":
        "./node_modules/@lobehub/icons/es/Cursor/components/Mono.mjs",
      "@lobehub/icons/es/MCP/Mono":
        "./node_modules/@lobehub/icons/es/MCP/components/Mono.mjs",
      "@lobehub/icons/es/N8n/Color":
        "./node_modules/@lobehub/icons/es/N8n/components/Color.mjs",
      "@lobehub/icons/es/OpenAI/Mono":
        "./node_modules/@lobehub/icons/es/OpenAI/components/Mono.mjs",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Link", value: '</.well-known/ucp>; rel="ucp"' },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy-Report-Only",
            value: buildReportOnlyCsp(),
          },
        ],
      },
      {
        source: "/:countryCode/products/:handle",
        headers: [{ key: "Vary", value: "Accept" }],
      },
    ]
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/:countryCode/products/:handle([^/.]+).md",
          destination: "/:countryCode/products/:handle/markdown",
        },
        {
          source: "/:countryCode/products/:handle([^/.]+)",
          has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
          destination: "/:countryCode/products/:handle/markdown",
        },
      ],
    }
  },
  logging: {
    fetches: {
      fullUrl: false,
    },
  },
  images: {
    unoptimized: false,
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production" || BACKEND_IS_LOCAL,
    formats: ["image/avif", "image/webp"],
    qualities: [75, 80, 82, 85],
    minimumCacheTTL: 3600,
    deviceSizes: [360, 480, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
      },
      {
        protocol: "https",
        hostname: "medusa-public-images.s3.eu-west-1.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.t3.storage.dev",
      },
      {
        protocol: "https",
        hostname: "*.storage.tigris.dev",
      },
      {
        protocol: "https",
        hostname: "*.fly.storage.tigris.dev",
      },
      ...(() => {
        const customUrl = process.env.TIGRIS_PUBLIC_URL || process.env.NEXT_PUBLIC_TIGRIS_PUBLIC_URL
        if (!customUrl) return []
        try {
          const parsed = new URL(customUrl)
          if (parsed.protocol === "https:" && parsed.hostname) {
            return [{ protocol: "https", hostname: parsed.hostname }]
          }
        } catch {
          // ignore malformed custom URL
        }
        return []
      })(),
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
}

const { withSentryConfig } = require("@sentry/nextjs/config")

module.exports = withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG || "null-tu",
  project: process.env.SENTRY_PROJECT || "myshop-sentry",
  silent: !process.env.CI,
})
