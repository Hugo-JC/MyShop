import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getCachedJson, setCachedJson } from "../../../../lib/cache"
import {
  buildThemeCacheControl,
  computeWeakEtag,
  matchesIfNoneMatch,
} from "../../../../lib/cache-headers"
import { getBackendEnv } from "../../../../lib/env"
import { resolveStoreWhatsAppNumber } from "../../../../lib/order-lifecycle"
import { getBackendEnv } from "../../../../lib/env"
import { resolveStoreWhatsAppNumber } from "../../../../lib/order-lifecycle"
import { normalizeSafeHost, verifyPreviewToken } from "../../../../lib/security"
import { resolveTenantContext } from "../../../../lib/tenant-resolution"
import { unwrapSections } from "../../../../lib/theme-guardrails"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { GetStoreThemeQuerySchema } from "../middlewares"

type CachedThemeEnvelope = {
  etag: string
  payload: Record<string, unknown>
}

const THEME_VARY_HEADER =
  "x-mystore-tenant, x-mystore-preview, x-forwarded-host, host"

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

  const headerTenant = (
    req.headers["x-myshop-tenant"] || req.headers["x-mystore-tenant"]
  ) as string | undefined
  const headerHost = normalizeSafeHost(
    (req.headers["x-forwarded-host"] as string | undefined) ||
      (req.headers.host as string | undefined)
  )

  const resolved = await resolveTenantContext(myshopService, {
    slug: tenant || undefined,
    headerSlug: headerTenant || undefined,
    host: normalizeSafeHost(queryHost) || headerHost,
    scope: req.scope,
  })

  if (!resolved.ok) {
    throw new MedusaError(
      resolved.status === "suspended" || resolved.status === "channel_conflict"
        ? MedusaError.Types.NOT_ALLOWED
        : MedusaError.Types.NOT_FOUND,
      resolved.message
    )
  }

  const store = resolved.store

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

  res.setHeader("Vary", THEME_VARY_HEADER)

  const cacheKey = `mystore:theme:${store.id}`
  if (!authorizedDraft) {
    const cached = await getCachedJson<CachedThemeEnvelope>(cacheKey)
    if (cached?.payload && cached.etag) {
      res.setHeader("Cache-Control", buildThemeCacheControl(false))
      res.setHeader("ETag", cached.etag)
      res.setHeader("X-Cache", "HIT")

      if (matchesIfNoneMatch(req.headers["if-none-match"], cached.etag)) {
        return res.status(304).end()
      }
      return res.status(200).json(cached.payload)
    }
  }

  const installations = await myshopService.listThemeInstallations(
    {
      store_id: store.id,
      status: "active",
    },
    { take: 1 }
  )

  if (installations.length === 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Nenhum tema ativo configurado para esta loja"
    )
  }

  const installation = installations[0]
  const releases = await myshopService.listThemeReleases(
    {
      theme_id: installation.theme_id,
      version: installation.theme_version,
    },
    { select: ["id", "manifest"], take: 1 }
  )

  const effectiveSettings = authorizedDraft
    ? installation.draft_settings_json
    : installation.settings_json
  const effectiveSections = unwrapSections(
    authorizedDraft
      ? installation.draft_sections_json
      : installation.sections_json
  ) as Record<string, unknown>[]

  const storeWhatsAppPhone = resolveStoreWhatsAppNumber(
    installation.settings_json as Record<string, unknown> | null,
    getBackendEnv().WHATSAPP_DEFAULT_ORDER_PHONE
  )

  const payload = {
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      status: store.status,
      primary_domain: store.primary_domain,
      sales_channel_id: store.sales_channel_id,
      default_country_code: store.default_country_code,
      whatsapp_phone: storeWhatsAppPhone,
      checkout_mode: getBackendEnv().CHECKOUT_MODE,
    },
    resolution_strategy: resolved.strategy,
    preview_mode: authorizedDraft ? "draft" : "published",
    theme: {
      theme_id: installation.theme_id,
      theme_version: installation.theme_version,
      published_revision: installation.published_revision,
      manifest: releases[0]?.manifest ?? null,
      settings: effectiveSettings,
      sections: effectiveSections,
    },
  }

  if (!authorizedDraft) {
    const etag = computeWeakEtag([
      store.id,
      store.slug,
      store.name,
      store.status,
      storeWhatsAppPhone ?? "",
      getBackendEnv().CHECKOUT_MODE,
      installation.theme_id,
      installation.theme_version,
      installation.published_revision,
      effectiveSettings as Record<string, unknown>,
      effectiveSections,
    ])
    await setCachedJson<CachedThemeEnvelope>(cacheKey, { etag, payload }, 120)
    res.setHeader("Cache-Control", buildThemeCacheControl(false))
    res.setHeader("ETag", etag)
    res.setHeader("X-Cache", "MISS")

    if (matchesIfNoneMatch(req.headers["if-none-match"], etag)) {
      return res.status(304).end()
    }
  } else {
    res.setHeader("Cache-Control", buildThemeCacheControl(true))
  }

  return res.status(200).json(payload)
}