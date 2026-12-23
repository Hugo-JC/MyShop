"use client"

import ClaudeColor from "@lobehub/icons/es/Claude/Color"
import CursorMono from "@lobehub/icons/es/Cursor/Mono"
import McpMono from "@lobehub/icons/es/MCP/Mono"
import N8nColor from "@lobehub/icons/es/N8n/Color"
import OpenAiMono from "@lobehub/icons/es/OpenAI/Mono"
import {
  getMcpApp,
  type McpAppId,
} from "@modules/theme-studio/lib/mcp-apps"

type BrandLogo = typeof CursorMono

// Apenas aplicativos com marca oficial no @lobehub/icons recebem logótipo.
const APP_LOGOS: Partial<Record<McpAppId, BrandLogo>> = {
  chatgpt: OpenAiMono,
  claude: ClaudeColor,
  cursor: CursorMono,
  n8n: N8nColor,
  custom: McpMono,
}

type McpAppLogoProps = {
  appId: McpAppId
  size?: number
  className?: string
}

export default function McpAppLogo({
  appId,
  size = 20,
  className,
}: McpAppLogoProps) {
  const Logo = APP_LOGOS[appId]

  if (Logo) {
    return <Logo aria-hidden="true" size={size} className={className} />
  }

  return (
    <span
      aria-hidden="true"
      className={`font-semibold leading-none tracking-[0.02em] ${
        className ?? ""
      }`}
      style={{ fontSize: Math.round(size * 0.52) }}
    >
      {getMcpApp(appId).monogram}
    </span>
  )
}
