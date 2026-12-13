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

type CachedResolvedTenant = {
  id: string
  name: string
  slug: string
  status: string
  primary_domain: string
}

const TENANT_RESOLVE_CACHE_TTL_SECONDS = 60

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

  let store: CachedResolvedTenant | null = null

  if (tenant) {
    const normalizedSlug = tenant.trim().toLowerCase()
    const resolveKey = `mystore:tenant-resolve:slug:${normalizedSlug}`
    store = await getCachedJson<CachedResolvedTenant>(resolveKey)

    if (!store) {
      const bySlug = await myshopService.listMyshopStores(
        { slug: normalizedSlug },
        {
          select: ["id", "name", "slug", "status", "primary_domain"],
          take: 1,
        }
      )
      if (!bySlug[0]) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Loja '${normalizedSlug}' nao encontrada`
        )
      }
      store = {
        id: bySlug[0].id,
        name: bySlug[0].name,
        slug: bySlug[0].slug,
        status: bySlug[0].status,
        primary_domain: bySlug[0].primary_domain,
      }
      await setCachedJson(resolveKey, store, TENANT_RESOLVE_CACHE_TTL_SECONDS)
    }
  } else if (normalizedHost) {
    const resolveKey = `mystore:tenant-resolve:host:${normalizedHost}`
    store = await getCachedJson<CachedResolvedTenant>(resolveKey)

    if (!store) {
      const domains = await myshopService.listStoreDomains(
        {
          hostname: normalizedHost,
          verification_status: "verified",
        },
        { select: ["id", "store_id", "hostname"], take: 1 }
      )
      if (
        domains.length > 0 &&
        isTrustedHost(
          normalizedHost,
          domains.map((d) => d.hostname)
        )
      ) {
        const found = await myshopService
          .retrieveMyshopStore(domains[0].store_id)
          .catch(() => null)
        if (found) {
          store = {
            id: found.id,
            name: found.name,
            slug: found.slug,
            status: found.status,
            primary_domain: found.primary_domain,
          }
          await setCachedJson(
            resolveKey,
            store,
            TENANT_RESOLVE_CACHE_TTL_SECONDS
          )
        }
      }
    }
  }

  if (!store) {
    const resolveKey = "mystore:tenant-resolve:default"
    store = await getCachedJson<CachedResolvedTenant>(resolveKey)
    if (!store) {
      const fallbackStores = await myshopService.listMyshopStores(
        { status: "active" },
        {
          select: ["id", "name", "slug", "status", "primary_domain"],
          take: 1,
        }
      )
      if (fallbackStores[0]) {
        store = {
          id: fallbackStores[0].id,
          name: fallbackStores[0].name,
          slug: fallbackStores[0].slug,
          status: fallbackStores[0].status,
          primary_domain: fallbackStores[0].primary_domain,
        }
        await setCachedJson(resolveKey, store, TENANT_RESOLVE_CACHE_TTL_SECONDS)
      }
    }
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
      res.setHeader("X-Cache", "HIT")
      return res.status(200).json(cached)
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
    res.setHeader("X-Cache", "MISS")
  } else {
    res.setHeader("Cache-Control", "private, no-store")
  }

  return res.status(200).json(payload)
}
