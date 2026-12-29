import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Globe2,
  Lock,
  Palette,
  RefreshCw,
  ShieldCheck,
  Store,
} from "../icons"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog"
import { Input } from "../ui/input"
import { Label } from "../ui/label"
import { sdk } from "../../lib/client"
import {
  normalizeAdminNameKey,
  slugifyAdminInput,
  validateAdminSlug,
  type AdminMystoreStore,
  type AdminThemeRelease,
} from "../../lib/design-tokens"
import { cn } from "../../lib/utils"

export type CreateStoreWizardPayload = {
  name: string
  slug: string
  primary_domain: string
  default_country_code: string
  theme_id?: string
  theme_version?: string
  tagline?: string
  category?: string
  openAfterCreate: boolean
}

type CreateStoreWizardProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  existingStores: AdminMystoreStore[]
  isSubmitting: boolean
  onSubmit: (payload: CreateStoreWizardPayload) => void
}

type WizardStep = 1 | 2 | 3

const DOMAIN_PATTERN =
  /^(?=.{1,120}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

const STORE_CATEGORIES = [
  "Moda",
  "Electrónica",
  "Beleza",
  "Alimentação",
  "Casa & Decoração",
  "Desporto",
  "Serviços",
  "Geral",
] as const

const MARKETS = [
  { code: "ao", label: "Angola", currency: "AOA / Kz" },
  { code: "pt", label: "Portugal", currency: "EUR / €" },
  { code: "mz", label: "Moçambique", currency: "MZN / MT" },
  { code: "cv", label: "Cabo Verde", currency: "CVE / $" },
  { code: "br", label: "Brasil", currency: "BRL / R$" },
  { code: "gb", label: "Reino Unido", currency: "GBP / £" },
] as const

const FALLBACK_PALETTE = {
  bg_canvas: "#f7fafd",
  bg_surface: "#ffffff",
  fg_primary: "#0f172a",
  fg_muted: "#64748b",
  accent_primary: "#255c8c",
  accent_foreground: "#ffffff",
}

const STEPS: Array<{ id: WizardStep; title: string; subtitle: string }> = [
  { id: 1, title: "Identidade", subtitle: "Nome, segmento e domínio" },
  { id: 2, title: "Mercado & Tema", subtitle: "País e visual inicial" },
  { id: 3, title: "Revisão", subtitle: "Confirmar provisionamento" },
]

export function CreateStoreWizard({
  open,
  onOpenChange,
  existingStores,
  isSubmitting,
  onSubmit,
}: CreateStoreWizardProps) {
  const [step, setStep] = useState<WizardStep>(1)
  const [slugTouched, setSlugTouched] = useState(false)
  const [domainTouched, setDomainTouched] = useState(false)
  const [openAfterCreate, setOpenAfterCreate] = useState(true)

  const [form, setForm] = useState({
    name: "",
    slug: "",
    primary_domain: "",
    default_country_code: "ao",
    category: "Geral",
    tagline: "",
    theme_id: "",
    theme_version: "",
  })

  const themesQuery = useQuery({
    queryKey: ["mystore-published-themes"],
    enabled: open,
    staleTime: 60_000,
    queryFn: () =>
      sdk.client.fetch<{ themes: AdminThemeRelease[] }>(
        "/admin/mystore/themes?release_status=published&limit=50"
      ),
  })

  const publishedThemes = useMemo(() => {
    const raw = themesQuery.data?.themes ?? []
    const seen = new Set<string>()
    return raw.filter((item) => {
      if (seen.has(item.theme_id)) return false
      seen.add(item.theme_id)
      return true
    })
  }, [themesQuery.data?.themes])

  useEffect(() => {
    if (!open) {
      setStep(1)
      setSlugTouched(false)
      setDomainTouched(false)
      setForm({
        name: "",
        slug: "",
        primary_domain: "",
        default_country_code: "ao",
        category: "Geral",
        tagline: "",
        theme_id: "",
        theme_version: "",
      })
    }
  }, [open])

  useEffect(() => {
    if (open && !form.theme_id && publishedThemes.length > 0) {
      const preferred =
        publishedThemes.find((t) => t.theme_id === "sky-blue") ??
        publishedThemes[0]
      setForm((prev) => ({
        ...prev,
        theme_id: preferred.theme_id,
        theme_version: preferred.version,
      }))
    }
  }, [open, form.theme_id, publishedThemes])

  const cleanedName = form.name.trim().replace(/\s+/g, " ")
  const nameConflict = useMemo(() => {
    if (!cleanedName) return null
    const key = normalizeAdminNameKey(cleanedName)
    return existingStores.find((s) => normalizeAdminNameKey(s.name) === key) ?? null
  }, [cleanedName, existingStores])

  const slugValidation = useMemo(() => validateAdminSlug(form.slug), [form.slug])
  const slugConflict = useMemo(
    () =>
      Boolean(
        slugValidation.valid &&
          existingStores.some((s) => s.slug.toLowerCase() === form.slug.trim().toLowerCase())
      ),
    [slugValidation.valid, form.slug, existingStores]
  )

  const trimmedDomain = form.primary_domain.trim().toLowerCase()
  const domainValid = DOMAIN_PATTERN.test(trimmedDomain)

  const step1Valid = Boolean(
    cleanedName.length >= 2 &&
      !nameConflict &&
      slugValidation.valid &&
      !slugConflict &&
      domainValid
  )

  const selectedMarket =
    MARKETS.find((m) => m.code === form.default_country_code) ?? MARKETS[0]
  const selectedTheme = publishedThemes.find((t) => t.theme_id === form.theme_id)
  const previewTokens = selectedTheme?.default_settings?.tokens
  const previewPalette = {
    bg_canvas: previewTokens?.bg_canvas || FALLBACK_PALETTE.bg_canvas,
    bg_surface: previewTokens?.bg_surface || FALLBACK_PALETTE.bg_surface,
    fg_primary: previewTokens?.fg_primary || FALLBACK_PALETTE.fg_primary,
    fg_muted: previewTokens?.fg_muted || FALLBACK_PALETTE.fg_muted,
    accent_primary:
      previewTokens?.accent_primary || FALLBACK_PALETTE.accent_primary,
    accent_foreground:
      previewTokens?.accent_foreground || FALLBACK_PALETTE.accent_foreground,
  }

  const previewName = cleanedName || "A tua nova loja"
  const previewSlug = form.slug.trim() || "nova-loja"
  const previewDomain = trimmedDomain || `${previewSlug}.myshop.ao`
  const previewTagline =
    form.tagline.trim() ||
    selectedTheme?.default_settings?.brand?.tagline ||
    "Curadoria exclusiva pronta para receber pedidos."

  const handleNameChange = (nextName: string) => {
    const autoSlug = slugifyAdminInput(nextName)
    setForm((prev) => {
      const nextSlug = slugTouched ? prev.slug : autoSlug
      const nextDomain = domainTouched
        ? prev.primary_domain
        : nextSlug
          ? `${nextSlug}.myshop.ao`
          : ""
      return {
        ...prev,
        name: nextName,
        slug: nextSlug,
        primary_domain: nextDomain,
      }
    })
  }

  const handleRegenerateSlug = () => {
    const autoSlug = slugifyAdminInput(form.name)
    setSlugTouched(false)
    setForm((prev) => ({
      ...prev,
      slug: autoSlug,
      primary_domain: domainTouched
        ? prev.primary_domain
        : autoSlug
          ? `${autoSlug}.myshop.ao`
          : "",
    }))
  }

  const handleSubmit = () => {
    if (!step1Valid || isSubmitting) return
    onSubmit({
      name: cleanedName,
      slug: form.slug.trim().toLowerCase(),
      primary_domain: trimmedDomain,
      default_country_code: form.default_country_code.trim().toLowerCase() || "ao",
      theme_id: form.theme_id || undefined,
      theme_version: form.theme_version || undefined,
      tagline: form.tagline.trim() || undefined,
      category: form.category || undefined,
      openAfterCreate,
    })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent className="max-w-[960px] max-h-[90vh] flex flex-col overflow-hidden p-0">
        <DialogHeader className="px-6 pt-5 pb-4">
          <DialogTitle className="text-[17px] font-semibold">
            Criar nova loja
          </DialogTitle>
          <DialogDescription>
            Configura a identidade, o mercado, o tema inicial e o isolamento da
            nova montra em 3 passos.
          </DialogDescription>

          <nav
            aria-label="Passos de criação da loja"
            className="mt-3 grid grid-cols-3 gap-2"
          >
            {STEPS.map((item) => {
              const isActive = step === item.id
              const isCompleted = step > item.id
              const clickable = item.id === 1 || (item.id > 1 && step1Valid)
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setStep(item.id)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[12px] border px-3 py-2 text-left transition-colors",
                    isActive
                      ? "border-[var(--fg-base)] bg-[var(--myshop-surface-subtle)] text-[var(--fg-base)]"
                      : isCompleted
                        ? "border-[var(--border-base)] bg-[var(--bg-base)] text-[var(--fg-base)] hover:bg-[var(--myshop-surface-subtle)]"
                        : "border-[var(--border-base)] bg-[var(--bg-base)] text-[var(--fg-muted)]",
                    clickable ? "cursor-pointer" : "cursor-not-allowed opacity-70"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold tabular-nums",
                      isActive
                        ? "bg-[var(--fg-base)] text-[var(--bg-base)]"
                        : isCompleted
                          ? "bg-[var(--myshop-success)] text-white"
                          : "bg-[var(--myshop-surface-subtle)] text-[var(--fg-subtle)]"
                    )}
                  >
                    {isCompleted ? <Check className="h-3.5 w-3.5" /> : item.id}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-semibold">
                      {item.title}
                    </span>
                    <span className="hidden truncate text-[11px] text-[var(--fg-subtle)] sm:block">
                      {item.subtitle}
                    </span>
                  </span>
                </button>
              )
            })}
          </nav>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.85fr)] lg:items-start">
            <div className="flex flex-col gap-5">
              {step === 1 && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="wizard-store-name">Nome da Loja</Label>
                    <Input
                      id="wizard-store-name"
                      value={form.name}
                      placeholder="Ex: Luanda Atelier"
                      maxLength={40}
                      onChange={(e) => handleNameChange(e.target.value)}
                    />
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      {nameConflict ? (
                        <span className="text-[var(--myshop-danger)]">
                          O nome &quot;{cleanedName}&quot; já está em uso.
                        </span>
                      ) : cleanedName.length > 0 && cleanedName.length < 2 ? (
                        <span className="text-[var(--myshop-danger)]">
                          Usa pelo menos 2 caracteres.
                        </span>
                      ) : (
                        <span className="text-[var(--fg-subtle)]">
                          Nome público apresentado na montra e nas faturas.
                        </span>
                      )}
                      <span className="shrink-0 tabular-nums text-[var(--fg-muted)]">
                        {form.name.length}/40
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label>Segmento do negócio</Label>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {STORE_CATEGORIES.map((category) => {
                        const active = form.category === category
                        return (
                          <button
                            key={category}
                            type="button"
                            onClick={() => setForm((p) => ({ ...p, category }))}
                            className={cn(
                              "h-9 rounded-[10px] border px-2.5 text-[12px] font-medium transition-colors whitespace-nowrap truncate cursor-pointer",
                              active
                                ? "border-[var(--fg-base)] bg-[var(--fg-base)] text-[var(--bg-base)]"
                                : "border-[var(--border-base)] bg-[var(--bg-base)] text-[var(--fg-subtle)] hover:bg-[var(--myshop-surface-subtle)] hover:text-[var(--fg-base)]"
                            )}
                          >
                            {category}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="wizard-store-tagline">
                      Descrição curta (opcional)
                    </Label>
                    <Input
                      id="wizard-store-tagline"
                      value={form.tagline}
                      maxLength={120}
                      placeholder="Ex: Moda contemporânea com entrega em Luanda."
                      onChange={(e) =>
                        setForm((p) => ({ ...p, tagline: e.target.value }))
                      }
                    />
                    <div className="flex items-center justify-between text-[11.5px] text-[var(--fg-subtle)]">
                      <span>Guardada como tagline inicial do tema.</span>
                      <span className="tabular-nums">{form.tagline.length}/120</span>
                    </div>
                  </div>

                  <div className="border-t border-[var(--border-base)] pt-4 flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="wizard-store-slug">
                          Slug da rota (minúsculas)
                        </Label>
                        <button
                          type="button"
                          onClick={handleRegenerateSlug}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--fg-subtle)] hover:text-[var(--fg-base)] cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Gerar do nome
                        </button>
                      </div>
                      <Input
                        id="wizard-store-slug"
                        value={form.slug}
                        placeholder="luanda-atelier"
                        className="font-mono"
                        onChange={(e) => {
                          setSlugTouched(true)
                          const nextSlug = e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, "")
                          setForm((prev) => ({
                            ...prev,
                            slug: nextSlug,
                            primary_domain: domainTouched
                              ? prev.primary_domain
                              : nextSlug
                                ? `${nextSlug}.myshop.ao`
                                : "",
                          }))
                        }}
                      />
                      {form.slug.length > 0 && !slugValidation.valid ? (
                        <p className="text-[12px] text-[var(--myshop-danger)]">
                          {slugValidation.reason}
                        </p>
                      ) : slugConflict ? (
                        <p className="text-[12px] text-[var(--myshop-danger)]">
                          O slug &apos;{form.slug}&apos; já está em uso.
                        </p>
                      ) : slugValidation.valid ? (
                        <p className="font-mono text-[11.5px] text-[var(--fg-subtle)]">
                          Rota pública: /{previewSlug}/{form.default_country_code}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="wizard-store-domain">Domínio principal</Label>
                      <Input
                        id="wizard-store-domain"
                        value={form.primary_domain}
                        placeholder="luanda-atelier.myshop.ao"
                        className="font-mono"
                        onChange={(e) => {
                          setDomainTouched(true)
                          setForm((prev) => ({
                            ...prev,
                            primary_domain: e.target.value.trim().toLowerCase(),
                          }))
                        }}
                      />
                      {form.primary_domain.length > 0 && !domainValid ? (
                        <p className="text-[12px] text-[var(--myshop-danger)]">
                          Indica apenas o hostname válido (sem http:// ou caminhos).
                        </p>
                      ) : (
                        <p className="text-[11.5px] text-[var(--fg-subtle)]">
                          Podes usar o subdomínio .myshop.ao ou um domínio próprio.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <Globe2 className="h-4 w-4 text-[var(--fg-subtle)]" />
                      <Label>Mercado e moeda principal</Label>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {MARKETS.map((market) => {
                        const active = form.default_country_code === market.code
                        return (
                          <button
                            key={market.code}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                default_country_code: market.code,
                              }))
                            }
                            className={cn(
                              "flex items-center justify-between rounded-[12px] border px-3.5 py-2.5 text-left transition-colors cursor-pointer",
                              active
                                ? "border-[var(--fg-base)] bg-[var(--myshop-surface-subtle)] text-[var(--fg-base)]"
                                : "border-[var(--border-base)] bg-[var(--bg-base)] text-[var(--fg-base)] hover:bg-[var(--myshop-surface-subtle)]"
                            )}
                          >
                            <span>
                              <span className="block text-[13px] font-medium">
                                {market.label}
                              </span>
                              <span className="font-mono text-[11px] uppercase text-[var(--fg-subtle)]">
                                {market.code} · {market.currency}
                              </span>
                            </span>
                            {active && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--fg-base)]" />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="border-t border-[var(--border-base)] pt-4 flex flex-col gap-2.5">
                    <div className="flex items-center gap-2">
                      <Palette className="h-4 w-4 text-[var(--fg-subtle)]" />
                      <Label>Tema inicial da montra</Label>
                    </div>

                    {themesQuery.isLoading ? (
                      <p className="text-[12.5px] text-[var(--fg-subtle)]">
                        A carregar temas publicados…
                      </p>
                    ) : publishedThemes.length === 0 ? (
                      <p className="text-[12.5px] text-[var(--fg-subtle)]">
                        Será instalado o tema padrão publicado do sistema.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {publishedThemes.map((theme) => {
                          const active = form.theme_id === theme.theme_id
                          const tokens = theme.default_settings?.tokens
                          const swatchBg = tokens?.bg_canvas || FALLBACK_PALETTE.bg_canvas
                          const swatchAccent =
                            tokens?.accent_primary || FALLBACK_PALETTE.accent_primary
                          const swatchSurface =
                            tokens?.bg_surface || FALLBACK_PALETTE.bg_surface
                          return (
                            <button
                              key={`${theme.theme_id}-${theme.version}`}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  theme_id: theme.theme_id,
                                  theme_version: theme.version,
                                }))
                              }
                              className={cn(
                                "flex flex-col gap-2.5 rounded-[12px] border p-3 text-left transition-colors cursor-pointer",
                                active
                                  ? "border-[var(--fg-base)] bg-[var(--myshop-surface-subtle)]"
                                  : "border-[var(--border-base)] bg-[var(--bg-base)] hover:bg-[var(--myshop-surface-subtle)]"
                              )}
                            >
                              <div
                                className="flex h-12 w-full items-end gap-1.5 rounded-[8px] border border-black/5 p-2"
                                style={{ backgroundColor: swatchBg }}
                              >
                                <span
                                  className="h-5 flex-1 rounded-[4px] border border-black/5"
                                  style={{ backgroundColor: swatchSurface }}
                                />
                                <span
                                  className="h-5 w-10 rounded-[4px]"
                                  style={{ backgroundColor: swatchAccent }}
                                />
                              </div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-[13px] font-semibold text-[var(--fg-base)]">
                                    {theme.name}
                                  </p>
                                  <p className="font-mono text-[11px] text-[var(--fg-subtle)]">
                                    {theme.theme_id} · v{theme.version}
                                  </p>
                                </div>
                                {active && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--fg-base)]" />
                                )}
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 border-t border-[var(--border-base)] pt-4 text-[13px] text-[var(--fg-base)]">
                    <input
                      type="checkbox"
                      checked={openAfterCreate}
                      onChange={(e) => setOpenAfterCreate(e.target.checked)}
                      className="h-4 w-4 rounded accent-[var(--fg-base)]"
                    />
                    <span>Abrir esta loja automaticamente após provisionar</span>
                  </label>
                </>
              )}

              {step === 3 && (
                <div className="flex flex-col gap-5">
                  <div className="divide-y divide-[var(--border-base)] border-y border-[var(--border-base)]">
                    <div className="flex items-center justify-between gap-4 py-3 text-[13px]">
                      <span className="text-[var(--fg-subtle)]">Nome da loja</span>
                      <span className="font-semibold text-[var(--fg-base)]">
                        {cleanedName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-[13px]">
                      <span className="text-[var(--fg-subtle)]">Segmento</span>
                      <span className="text-[var(--fg-base)]">{form.category}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-[13px]">
                      <span className="text-[var(--fg-subtle)]">Slug e rota</span>
                      <span className="font-mono text-[12.5px] text-[var(--fg-base)]">
                        /{previewSlug}/{form.default_country_code}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-[13px]">
                      <span className="text-[var(--fg-subtle)]">Domínio</span>
                      <span className="font-mono text-[12.5px] text-[var(--fg-base)]">
                        {previewDomain}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-[13px]">
                      <span className="text-[var(--fg-subtle)]">Mercado</span>
                      <span className="text-[var(--fg-base)]">
                        {selectedMarket.label} · {selectedMarket.currency}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-[13px]">
                      <span className="text-[var(--fg-subtle)]">Tema inicial</span>
                      <span className="font-mono text-[12.5px] text-[var(--fg-base)]">
                        {selectedTheme
                          ? `${selectedTheme.name} (v${selectedTheme.version})`
                          : form.theme_id || "sky-blue"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--fg-base)]">
                      <ShieldCheck className="h-4 w-4 text-[var(--myshop-success)]" />
                      <span>O que será provisionado isoladamente</span>
                    </div>
                    <ul className="space-y-1.5 text-[12.5px] text-[var(--fg-subtle)]">
                      <li className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-[var(--myshop-success)]" />
                        Canal de vendas exclusivo (produtos, SKUs, tags e coleções isolados)
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-[var(--myshop-success)]" />
                        Registo de domínio principal ({previewDomain})
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-[var(--myshop-success)]" />
                        Instalação e publicação inicial do tema (Rev #1)
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-[var(--myshop-success)]" />
                        Espaço de armazenamento dedicado para media da loja
                      </li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            <aside
              aria-label="Pré-visualização da loja"
              className="flex flex-col gap-3 rounded-[16px] border border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] p-4 lg:sticky lg:top-0"
            >
              <div className="flex items-center justify-between text-[11.5px] text-[var(--fg-subtle)]">
                <span className="font-medium text-[var(--fg-base)]">
                  Pré-visualização
                </span>
                <span className="font-mono uppercase">
                  {selectedMarket.code} · {selectedMarket.currency.split(" ")[0]}
                </span>
              </div>

              <div
                className="overflow-hidden rounded-[12px] border border-black/10"
                style={{ backgroundColor: previewPalette.bg_canvas }}
              >
                <div className="flex items-center gap-1.5 border-b border-black/10 bg-black/[0.03] px-3 py-2 text-[10.5px] text-[var(--fg-subtle)]">
                  <Lock className="h-3 w-3 shrink-0" />
                  <span className="truncate font-mono">{previewDomain}</span>
                </div>

                <div
                  className="flex items-center justify-between border-b border-black/5 px-3.5 py-2.5"
                  style={{ backgroundColor: previewPalette.bg_surface }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-[11px] font-bold"
                      style={{
                        backgroundColor: previewPalette.accent_primary,
                        color: previewPalette.accent_foreground,
                      }}
                    >
                      {previewName.slice(0, 1).toUpperCase()}
                    </span>
                    <span
                      className="truncate text-[12px] font-semibold"
                      style={{ color: previewPalette.fg_primary }}
                    >
                      {previewName}
                    </span>
                  </div>
                  <span
                    className="text-[10.5px]"
                    style={{ color: previewPalette.fg_muted }}
                  >
                    {form.category}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5 px-3.5 py-5">
                  <p
                    className="text-[15px] font-semibold leading-snug"
                    style={{ color: previewPalette.fg_primary }}
                  >
                    {previewName}
                  </p>
                  <p
                    className="line-clamp-2 text-[11.5px] leading-relaxed"
                    style={{ color: previewPalette.fg_muted }}
                  >
                    {previewTagline}
                  </p>
                  <span
                    className="mt-1 inline-flex w-fit items-center rounded-[7px] px-3 py-1.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: previewPalette.accent_primary,
                      color: previewPalette.accent_foreground,
                    }}
                  >
                    Explorar catálogo
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11.5px] text-[var(--fg-subtle)]">
                <Store className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate font-mono">
                  /{previewSlug}/{form.default_country_code}
                </span>
              </div>
            </aside>
          </div>
        </div>

        <DialogFooter className="justify-between px-6 py-4">
          <Button
            variant="secondary"
            disabled={isSubmitting}
            onClick={() => {
              if (step === 1) onOpenChange(false)
              else setStep((prev) => (prev - 1) as WizardStep)
            }}
          >
            {step === 1 ? (
              "Cancelar"
            ) : (
              <>
                <ArrowLeft className="h-3.5 w-3.5" />
                Anterior
              </>
            )}
          </Button>

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <Button
                variant="primary"
                disabled={step === 1 && !step1Valid}
                onClick={() => setStep((prev) => (prev + 1) as WizardStep)}
              >
                Continuar
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                variant="primary"
                disabled={!step1Valid}
                loading={isSubmitting}
                onClick={handleSubmit}
              >
                Provisionar Loja
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
