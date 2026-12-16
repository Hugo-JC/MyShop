import { sdk } from "@lib/config"
import {
  DEFAULT_SECTIONS,
  ResolvedTenantTheme,
  SectionInstance,
  ThemeManifest,
  ThemeSettings,
  ThemeValidationReport,
} from "@lib/theme-engine/contracts"
import { getRegisteredTheme } from "@lib/theme-engine/registry"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/obsidian-noir"
import { cookies, headers } from "next/headers"
import { shouldUseMockMyStore } from "@lib/mock-mystore"
import { DEFAULT_TENANT_SLUG } from "@lib/tenant"

export type AdminThemeReleaseDTO = {
  id: string
  theme_id: string
  version: string
  name: string
  description: string | null
  engine_api_version: string
  release_status: string
  manifest: ThemeManifest
  default_settings: ThemeSettings
  default_sections: SectionInstance[]
}

export type AdminPublicationDTO = {
  id: string
  publication_number: number
  theme_id: string
  theme_version: string
  settings_snapshot: ThemeSettings
  sections_snapshot: SectionInstance[]
  validation_report: ThemeValidationReport
  published_by: string
  published_at: string
}

export type AdminMyshopStoreDTO = {
  id: string
  name: string
  slug: string
  status: "active" | "suspended"
  primary_domain: string
  sales_channel_id?: string | null
  installation: {
    id: string
    theme_id: string
    theme_version: string
    published_revision: number
    settings_json: ThemeSettings
    draft_settings_json: ThemeSettings
    sections_json: SectionInstance[]
    draft_sections_json: SectionInstance[]
    validation_report: ThemeValidationReport | null
  } | null
  publications: AdminPublicationDTO[]
}

export const TENANT_COOKIE_NAME = "_mystore_tenant"
export const LEGACY_TENANT_COOKIE_NAME = "_myshop_tenant"

export async function getActiveTenantIdentifier(): Promise<{
  tenant?: string
  host?: string
  preview?: boolean
  previewToken?: string
}> {
  try {
    const cookieStore = await cookies()
    const tenantCookie =
      cookieStore.get(TENANT_COOKIE_NAME)?.value ??
      cookieStore.get(LEGACY_TENANT_COOKIE_NAME)?.value
    const reqHeaders = await headers()
    const headerTenant =
      reqHeaders.get("x-mystore-tenant") ||
      reqHeaders.get("x-myshop-tenant") ||
      undefined
    const preview =
      (reqHeaders.get("x-mystore-preview") ||
        reqHeaders.get("x-myshop-preview")) === "draft"
    const previewToken =
      reqHeaders.get("x-mystore-preview-token") || undefined
    const host =
      reqHeaders.get("x-forwarded-host") || reqHeaders.get("host") || undefined
    return {
      tenant: headerTenant || tenantCookie || undefined,
      host,
      preview,
      previewToken,
    }
  } catch {
    return {}
  }
}

export async function resolveTenantTheme(override?: {
  tenant?: string
  host?: string
  preview?: boolean
  previewToken?: string
}): Promise<ResolvedTenantTheme> {
  const detected =
    override?.tenant || override?.host
      ? override
      : await getActiveTenantIdentifier()

  const query: Record<string, string> = {}
  if (detected.tenant) query.tenant = detected.tenant
  if (detected.host) query.host = detected.host
  if (override?.preview ?? detected.preview) query.preview = "draft"
  if (override?.previewToken ?? detected.previewToken) {
    query.preview_token = (override?.previewToken ?? detected.previewToken)!
  }

  try {
    const res = await sdk.client.fetch<ResolvedTenantTheme>(
      "/store/mystore/theme",
      {
        method: "GET",
        query,
        cache: "no-store",
      }
    )

    const registered = getRegisteredTheme(
      res.theme.theme_id,
      res.theme.theme_version
    )
    if (!registered) {
      throw new Error(
        `Tema '${res.theme.theme_id}@${res.theme.theme_version}' nao registrado no build.`
      )
    }

    return res
  } catch (error) {
    if (!shouldUseMockMyStore()) {
      throw error
    }

    const obsidianNoir = getRegisteredTheme("obsidian-noir", "1.0.0")!
    return {
      store: {
        id: "mstore_flagship",
        name: "Flagship Store",
        slug: DEFAULT_TENANT_SLUG,
        primary_domain: `${DEFAULT_TENANT_SLUG}.myshop.local`,
        sales_channel_id: null,
      },
      theme: {
        theme_id: "obsidian-noir",
        theme_version: "1.0.0",
        published_revision: 1,
        manifest: obsidianNoir.manifest,
        settings: OBSIDIAN_NOIR_DEFAULT_SETTINGS,
        sections: DEFAULT_SECTIONS,
      },
    }
  }
}

export async function listOfficialThemes(): Promise<AdminThemeReleaseDTO[]> {
  const res = await sdk.client.fetch<{ themes: AdminThemeReleaseDTO[] }>(
    "/store/mystore/themes",
    {
      method: "GET",
      cache: "no-store",
    }
  )
  return res.themes ?? []
}

export async function listAdminTenantStores(): Promise<AdminMyshopStoreDTO[]> {
  const res = await sdk.client.fetch<{ stores: AdminMyshopStoreDTO[] }>(
    "/admin/mystore/stores",
    {
      method: "GET",
      cache: "no-store",
    }
  )
  return res.stores ?? []
}
