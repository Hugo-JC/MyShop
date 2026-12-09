import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { unwrapSections } from "../../../../lib/theme-guardrails"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { GetStoreThemeQuerySchema } from "../middlewares"

function normalizeHost(raw?: string): string | undefined {
  if (!raw) return undefined
  return raw.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "")
}

export async function GET(
  req: MedusaRequest<unknown, GetStoreThemeQuerySchema>,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const { host: queryHost, tenant } = req.validatedQuery || {}

  const headerHost = normalizeHost(
    (req.headers["x-forwarded-host"] as string | undefined) ||
      (req.headers.host as string | undefined)
  )
  const normalizedHost = normalizeHost(queryHost) || headerHost

  let store = null as Awaited<
    ReturnType<MyshopModuleService["listMyshopStores"]>
  >[number] | null

  if (tenant) {
    const bySlug = await myshopService.listMyshopStores({
      slug: tenant.toLowerCase(),
    })
    store = bySlug[0] ?? null
  } else if (normalizedHost) {
    const domains = await myshopService.listStoreDomains({
      hostname: normalizedHost,
      verification_status: "verified",
    })
    if (domains.length > 0) {
      store = await myshopService.retrieveMyshopStore(domains[0].store_id)
    }
  }

  if (!store) {
    const fallbackStores = await myshopService.listMyshopStores(
      { status: "active" },
      { take: 1 }
    )
    store = fallbackStores[0] ?? null
  }

  if (!store || store.status !== "active") {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Loja nao encontrada ou suspensa"
    )
  }

  const installations = await myshopService.listThemeInstallations({
    store_id: store.id,
    status: "active",
  })

  if (installations.length === 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Nenhum tema ativo configurado para esta loja"
    )
  }

  const installation = installations[0]
  const releases = await myshopService.listThemeReleases({
    theme_id: installation.theme_id,
    version: installation.theme_version,
  })

  return res.status(200).json({
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      primary_domain: store.primary_domain,
    },
    theme: {
      theme_id: installation.theme_id,
      theme_version: installation.theme_version,
      published_revision: installation.published_revision,
      manifest: releases[0]?.manifest ?? null,
      settings: installation.settings_json,
      sections: unwrapSections(installation.sections_json),
    },
  })
}
