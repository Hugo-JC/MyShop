import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getCachedJson, setCachedJson } from "../../../../lib/cache"
import {
  isTrustedHost,
  normalizeSafeHost,
  verifyPreviewToken,
} from "../../../../lib/security"
import { unwrapSections } from "../../../../lib/theme-guardrails"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { GetStoreThemeQuerySchema } from "../middlewares"

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, GetStoreThemeQuerySchema>,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const {
    host: queryHost,
    tenant,
    preview,
    preview_token: previewToken,
  } = req.validatedQuery || {}

  const headerHost = normalizeSafeHost(
    (req.headers["x-forwarded-host"] as string | undefined) ||
      (req.headers.host as string | undefined)
  )
  const normalizedHost = normalizeSafeHost(queryHost) || headerHost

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
    if (
      domains.length > 0 &&
      isTrustedHost(
        normalizedHost,
        domains.map((d) => d.hostname)
      )
    ) {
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

  const isAdminActor = req.auth_context?.actor_type === "user"
  const wantsDraft = preview === "draft"
  const authorizedDraft =
    wantsDraft &&
    (isAdminActor || verifyPreviewToken(previewToken, store.id, store.slug))

  if (wantsDraft && !authorizedDraft) {
    return res.status(403).json({
      type: "forbidden_preview",
      message: "Token de preview expirado ou invalido para rascunho.",
    })
  }

  const cacheKey = `mystore:theme:${store.id}`
  if (!authorizedDraft) {
    const cached = await getCachedJson<Record<string, unknown>>(cacheKey)
    if (cached) {
      res.setHeader(
        "Cache-Control",
        "public, max-age=60, stale-while-revalidate=120"
      )
      return res.status(200).json(cached)
    }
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

  const payload = {
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      primary_domain: store.primary_domain,
    },
    preview_mode: authorizedDraft ? "draft" : "published",
    theme: {
      theme_id: installation.theme_id,
      theme_version: installation.theme_version,
      published_revision: installation.published_revision,
      manifest: releases[0]?.manifest ?? null,
      settings: authorizedDraft
        ? installation.draft_settings_json
        : installation.settings_json,
      sections: unwrapSections(
        authorizedDraft
          ? installation.draft_sections_json
          : installation.sections_json
      ),
    },
  }

  if (!authorizedDraft) {
    await setCachedJson(cacheKey, payload, 120)
    res.setHeader(
      "Cache-Control",
      "public, max-age=60, stale-while-revalidate=120"
    )
  } else {
    res.setHeader("Cache-Control", "private, no-store")
  }

  return res.status(200).json(payload)
}
