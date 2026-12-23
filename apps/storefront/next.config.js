const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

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
        headers: [{ key: "Link", value: '</.well-known/ucp>; rel="ucp"' }],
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
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: false,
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
        protocol: "https",
        hostname: "medusa-public-images.s3.eu-west-1.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.backblazeb2.com",
      },
      {
        protocol: "https",
        hostname: "*.r2.dev",
      },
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

module.exports = nextConfig
