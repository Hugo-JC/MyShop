"use server"

import { sdk } from "@lib/config"
import type {
  AdminMyshopStoreDTO,
  AdminPublicationDTO,
  AdminThemeReleaseDTO,
} from "@lib/data/themes"
import { TENANT_COOKIE_NAME } from "@lib/data/themes"
import { getCookieSecurityOptions } from "@lib/data/cookies"
import type {
  SectionInstance,
  ThemeSettings,
  ThemeValidationReport,
} from "@lib/theme-engine/contracts"
import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

export async function setActiveTenantCookieAction(
  tenantSlug: string
): Promise<{ ok: true; tenant: string }> {
  const cleanSlug = tenantSlug.trim().toLowerCase()
  const cookieStore = await cookies()
  const opts = await getCookieSecurityOptions({
    httpOnly: false,
    maxAge: 60 * 60 * 24 * 30,
  })
  cookieStore.set(TENANT_COOKIE_NAME, cleanSlug, opts)
  revalidatePath("/", "layout")
  return { ok: true, tenant: cleanSlug }
}

export async function listStudioStateAction(): Promise<{
  stores: AdminMyshopStoreDTO[]
  themes: AdminThemeReleaseDTO[]
}> {
  const [storesRes, themesRes] = await Promise.all([
    sdk.client.fetch<{ stores: AdminMyshopStoreDTO[] }>("/admin/mystore/stores", {
      method: "GET",
      cache: "no-store",
    }),
    sdk.client.fetch<{ themes: AdminThemeReleaseDTO[] }>("/admin/mystore/themes", {
      method: "GET",
      cache: "no-store",
    }),
  ])

  return {
    stores: storesRes.stores ?? [],
    themes: themesRes.themes ?? [],
  }
}

export async function provisionTenantStoreAction(input: {
  name: string
  slug: string
  primary_domain: string
  theme_id?: string
  theme_version?: string
}): Promise<{ store: AdminMyshopStoreDTO }> {
  const res = await sdk.client.fetch<{ store: AdminMyshopStoreDTO }>(
    "/admin/mystore/stores",
    {
      method: "POST",
      body: {
        name: input.name,
        slug: input.slug,
        primary_domain: input.primary_domain,
        theme_id: input.theme_id ?? "sky-blue",
        theme_version: input.theme_version ?? "1.0.0",
      },
    }
  )

  if (res.store?.slug) {
    const cookieStore = await cookies()
    const opts = await getCookieSecurityOptions({
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 30,
    })
    cookieStore.set(TENANT_COOKIE_NAME, res.store.slug, opts)
  }
  revalidatePath("/", "layout")
  return res
}

export async function validateThemeDraftAction(input: {
  settings: ThemeSettings
  sections: SectionInstance[]
}): Promise<{ valid: boolean; report: ThemeValidationReport }> {
  return sdk.client.fetch<{ valid: boolean; report: ThemeValidationReport }>(
    "/admin/mystore/themes/validate",
    {
      method: "POST",
      body: input,
    }
  )
}

export async function saveThemeDraftAction(input: {
  storeId: string
  settings: ThemeSettings
  sections: SectionInstance[]
}): Promise<{
  installation: AdminMyshopStoreDTO["installation"]
  report: ThemeValidationReport
}> {
  const res = await sdk.client.fetch<{
    installation: AdminMyshopStoreDTO["installation"]
    report: ThemeValidationReport
  }>(`/admin/mystore/stores/${input.storeId}/theme/draft`, {
    method: "POST",
    body: {
      settings: input.settings,
      sections: input.sections,
    },
  })
  revalidatePath("/", "layout")
  return res
}

export async function publishThemeAction(storeId: string): Promise<{
  installation: AdminMyshopStoreDTO["installation"]
  publication: AdminPublicationDTO
  report: ThemeValidationReport
}> {
  const res = await sdk.client.fetch<{
    installation: AdminMyshopStoreDTO["installation"]
    publication: AdminPublicationDTO
    report: ThemeValidationReport
  }>(`/admin/mystore/stores/${storeId}/theme/publish`, {
    method: "POST",
  })
  revalidatePath("/", "layout")
  return res
}

export async function switchStoreThemeAction(input: {
  storeId: string
  theme_id: string
  theme_version: string
  publish_immediately?: boolean
}): Promise<{ installation: AdminMyshopStoreDTO["installation"] }> {
  const res = await sdk.client.fetch<{
    installation: AdminMyshopStoreDTO["installation"]
  }>(`/admin/mystore/stores/${input.storeId}/theme/switch`, {
    method: "POST",
    body: {
      theme_id: input.theme_id,
      theme_version: input.theme_version,
      publish_immediately: input.publish_immediately ?? true,
    },
  })
  revalidatePath("/", "layout")
  return res
}

export async function rollbackStoreThemeAction(input: {
  storeId: string
  publication_id: string
}): Promise<{
  installation: AdminMyshopStoreDTO["installation"]
  publication: AdminPublicationDTO
}> {
  const res = await sdk.client.fetch<{
    installation: AdminMyshopStoreDTO["installation"]
    publication: AdminPublicationDTO
  }>(`/admin/mystore/stores/${input.storeId}/theme/rollback`, {
    method: "POST",
    body: {
      publication_id: input.publication_id,
    },
  })
  revalidatePath("/", "layout")
  return res
}
