/**
 * Create-store wizard — full-screen onboarding flow.
 *
 * Left: one question per step (negócio → endereço → mercado → tema → revisão).
 * Right: a dark stage with the REAL storefront theme preview
 * (ThemePreviewCanvas), updated live with the name, tagline and theme picked.
 *
 * The payload sent to POST /admin/mystore/stores is unchanged; this file is
 * presentation only.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Check,
  Football,
  Globe2,
  Laptop,
  Link2,
  Loader,
  Lock,
  Monitor,
  Palette,
  Pencil,
  Perfume,
  RefreshCw,
  ShieldCheck,
  Shirt,
  Smartphone,
  Sofa,
  Sparkles,
  Store,
  Utensils,
  X,
} from "../icons"
import { ThemePreviewCanvas } from "../theme-preview-canvas"
import { sdk } from "../../lib/client"
import { resolveBundledAdminAssetUrl } from "../../lib/bundled-theme-assets"
import {
  normalizeAdminNameKey,
  slugifyAdminInput,
  validateAdminSlug,
  type AdminMystoreStore,
  type AdminThemeRelease,
  type ThemeSettingsShape,
} from "../../lib/design-tokens"
import { ADMIN_LOGO_URL } from "../../shell/sidebar-brand"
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

type WizardStep = 0 | 1 | 2 | 3 | 4
type DomainMode = "myshop" | "custom"
type IconType = typeof Store

const MYSHOP_SUFFIX = ".myshop.ao"

const DOMAIN_PATTERN =
  /^(?=.{1,120}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

const STORE_CATEGORIES: Array<{ id: string; label: string; hint: string; icon: IconType }> = [
  { id: "Moda", label: "Moda", hint: "Roupa e acessórios", icon: Shirt },
  { id: "Electrónica", label: "Electrónica", hint: "Tecnologia e gadgets", icon: Laptop },
  { id: "Beleza", label: "Beleza", hint: "Cosmética e cuidado", icon: Perfume },
  { id: "Alimentação", label: "Alimentação", hint: "Comida e bebidas", icon: Utensils },
  { id: "Casa & Decoração", label: "Casa", hint: "Decoração e mobiliário", icon: Sofa },
  { id: "Desporto", label: "Desporto", hint: "Equipamento e fitness", icon: Football },
  { id: "Serviços", label: "Serviços", hint: "Reservas e consultoria", icon: Briefcase },
  { id: "Geral", label: "Outro", hint: "Um pouco de tudo", icon: Store },
]

const MARKETS = [
  { code: "ao", label: "Angola", currency: "AOA", symbol: "Kz", note: "Kwanza angolano" },
  { code: "pt", label: "Portugal", currency: "EUR", symbol: "€", note: "Euro" },
  { code: "mz", label: "Moçambique", currency: "MZN", symbol: "MT", note: "Metical" },
  { code: "cv", label: "Cabo Verde", currency: "CVE", symbol: "$", note: "Escudo cabo-verdiano" },
  { code: "br", label: "Brasil", currency: "BRL", symbol: "R$", note: "Real brasileiro" },
  { code: "gb", label: "Reino Unido", currency: "GBP", symbol: "£", note: "Libra esterlina" },
] as const

const STEPS: Array<{ id: WizardStep; label: string; icon: IconType }> = [
  { id: 0, label: "Negócio", icon: Sparkles },
  { id: 1, label: "Endereço", icon: Link2 },
  { id: 2, label: "Mercado", icon: Globe2 },
  { id: 3, label: "Visual", icon: Palette },
  { id: 4, label: "Revisão", icon: BadgeCheck },
]

const FONT_LABELS: Record<string, string> = {
  "plus-jakarta-dm": "Plus Jakarta · DM Sans",
  "outfit-dm": "Outfit · DM Sans",
  "playfair-source": "Playfair · Source Serif",
}

const PROVISION_STEPS = [
  "Canal de vendas exclusivo",
  "Domínio principal",
  "Tema e primeira publicação",
  "Espaço de media isolado",
]

/** A brand-new store has no products yet — show the theme's real empty state. */
const NEW_STORE_CATALOG = { products: [], collections: [], loading: false, failed: false }

const EMPTY_FORM = {
  name: "",
  slug: "",
  custom_domain: "",
  default_country_code: "ao",
  category: "Geral",
  tagline: "",
  theme_id: "",
  theme_version: "",
}

function radiusLabel(px?: number): string {
  if (px === undefined || px === null) return "Cantos padrão"
  if (px <= 2) return "Cantos retos"
  if (px <= 8) return "Cantos suaves"
  return "Cantos arredondados"
}

/* -------------------------------------------------------------------------- */
/* Scaled live preview                                                         */
/* -------------------------------------------------------------------------- */

function ScaledPreview({
  settings,
  viewport,
}: {
  settings: ThemeSettingsShape
  viewport: "desktop" | "mobile"
}) {
  const outerRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const baseWidth = viewport === "desktop" ? 1280 : 390
  const [scale, setScale] = useState(0.5)
  const [innerHeight, setInnerHeight] = useState(0)

  useLayoutEffect(() => {
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return
    const update = () => {
      const available = outer.clientWidth
      setScale(Math.min(1, available / baseWidth))
      setInnerHeight(inner.offsetHeight)
    }
    update()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(update)
    ro.observe(outer)
    ro.observe(inner)
    return () => ro.disconnect()
  }, [baseWidth])

  return (
    <div ref={outerRef} className="myshop-wizard__scaler">
      <div style={{ height: innerHeight * scale }}>
        <div
          ref={innerRef}
          className="myshop-wizard__scaled"
          style={{ width: baseWidth, transform: `scale(${scale})` }}
        >
          <ThemePreviewCanvas
            settings={settings}
            focusSection="all"
            viewport={viewport}
            inspectorEnabled={false}
            catalog={NEW_STORE_CATALOG}
          />
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Wizard                                                                      */
/* -------------------------------------------------------------------------- */

export function CreateStoreWizard({
  open,
  onOpenChange,
  existingStores,
  isSubmitting,
  onSubmit,
}: CreateStoreWizardProps) {
  const [step, setStep] = useState<WizardStep>(0)
  const [direction, setDirection] = useState<"forward" | "back">("forward")
  const [slugTouched, setSlugTouched] = useState(false)
  const [domainMode, setDomainMode] = useState<DomainMode>("myshop")
  const [openAfterCreate, setOpenAfterCreate] = useState(true)
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop")
  const [provisionTick, setProvisionTick] = useState(0)
  const [form, setForm] = useState(EMPTY_FORM)
  const nameInputRef = useRef<HTMLInputElement>(null)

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

  // Reset everything when the flow closes.
  useEffect(() => {
    if (!open) {
      setStep(0)
      setDirection("forward")
      setSlugTouched(false)
      setDomainMode("myshop")
      setOpenAfterCreate(true)
      setViewport("desktop")
      setForm(EMPTY_FORM)
    }
  }, [open])

  // Preselect a theme once the catalogue arrives.
  useEffect(() => {
    if (open && !form.theme_id && publishedThemes.length > 0) {
      const preferred =
        publishedThemes.find((t) => t.theme_id === "sky-blue") ?? publishedThemes[0]
      setForm((prev) => ({
        ...prev,
        theme_id: preferred.theme_id,
        theme_version: preferred.version,
      }))
    }
  }, [open, form.theme_id, publishedThemes])

  // Cosmetic provisioning progress while the request runs.
  useEffect(() => {
    if (!isSubmitting) {
      setProvisionTick(0)
      return
    }
    const id = window.setInterval(
      () => setProvisionTick((t) => Math.min(t + 1, PROVISION_STEPS.length - 1)),
      900
    )
    return () => window.clearInterval(id)
  }, [isSubmitting])

  /* ---------- validation ---------- */
  const cleanedName = form.name.trim().replace(/\s+/g, " ")
  const nameConflict = useMemo(() => {
    if (!cleanedName) return null
    const key = normalizeAdminNameKey(cleanedName)
    return existingStores.find((s) => normalizeAdminNameKey(s.name) === key) ?? null
  }, [cleanedName, existingStores])
  const nameValid = cleanedName.length >= 2 && !nameConflict

  const slug = form.slug.trim().toLowerCase()
  const slugValidation = useMemo(() => validateAdminSlug(slug), [slug])
  const slugConflict = Boolean(
    slugValidation.valid && existingStores.some((s) => s.slug.toLowerCase() === slug)
  )

  const primaryDomain =
    domainMode === "myshop"
      ? slug
        ? `${slug}${MYSHOP_SUFFIX}`
        : ""
      : form.custom_domain.trim().toLowerCase()
  const domainValid = DOMAIN_PATTERN.test(primaryDomain)
  const domainConflict = Boolean(
    domainValid &&
      existingStores.some((s) => (s.primary_domain ?? "").toLowerCase() === primaryDomain)
  )
  const addressValid = slugValidation.valid && !slugConflict && domainValid && !domainConflict
  const allValid = nameValid && addressValid

  const stepValid: Record<WizardStep, boolean> = {
    0: nameValid,
    1: addressValid,
    2: true,
    3: true,
    4: allValid,
  }
  const canReach = (target: WizardStep) => {
    for (let i = 0; i < target; i += 1) {
      if (!stepValid[i as WizardStep]) return false
    }
    return true
  }

  /* ---------- derived preview data ---------- */
  const selectedMarket = MARKETS.find((m) => m.code === form.default_country_code) ?? MARKETS[0]
  const selectedTheme = publishedThemes.find((t) => t.theme_id === form.theme_id)
  const selectedCategory =
    STORE_CATEGORIES.find((c) => c.id === form.category) ?? STORE_CATEGORIES[7]
  const previewName = cleanedName || "A tua loja"
  const previewSlug = slug || "a-tua-loja"
  const previewDomain = primaryDomain || `${previewSlug}${MYSHOP_SUFFIX}`

  const previewSettings = useMemo<ThemeSettingsShape | null>(() => {
    const base = selectedTheme?.default_settings as ThemeSettingsShape | null | undefined
    if (!base?.tokens || !base.hero) return null
    return {
      ...base,
      brand: {
        ...base.brand,
        store_name: previewName,
        tagline: form.tagline.trim() || base.brand?.tagline,
      },
      footer: { ...base.footer, copyright_owner: previewName },
    }
  }, [selectedTheme, previewName, form.tagline])

  /* ---------- handlers ---------- */
  const update = (patch: Partial<typeof EMPTY_FORM>) => setForm((p) => ({ ...p, ...patch }))

  const handleNameChange = (nextName: string) => {
    setForm((prev) => ({
      ...prev,
      name: nextName,
      slug: slugTouched ? prev.slug : slugifyAdminInput(nextName),
    }))
  }

  const goTo = useCallback(
    (target: WizardStep) => {
      setDirection(target >= step ? "forward" : "back")
      setStep(target)
    },
    [step]
  )

  const handleSubmit = () => {
    if (!allValid || isSubmitting) return
    onSubmit({
      name: cleanedName,
      slug,
      primary_domain: primaryDomain,
      default_country_code: form.default_country_code || "ao",
      theme_id: form.theme_id || undefined,
      theme_version: form.theme_version || undefined,
      tagline: form.tagline.trim() || undefined,
      category: form.category || undefined,
      openAfterCreate,
    })
  }

  const next = () => {
    if (!stepValid[step]) return
    if (step === 4) handleSubmit()
    else goTo((step + 1) as WizardStep)
  }
  const back = () => {
    if (step > 0) goTo((step - 1) as WizardStep)
  }

  const onFormKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
    const target = event.target as HTMLElement
    if (target.tagName === "TEXTAREA" || target.tagName === "BUTTON") return
    event.preventDefault()
    next()
  }

  /* ---------- step content ---------- */
  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <>
            <StepHeading
              eyebrow="Passo 1 de 5"
              title="Vamos dar nome à tua loja"
              lead="É o nome que os clientes vão ver na montra, nos e-mails e nas faturas. Podes mudá-lo mais tarde."
            />
            <div className="myshop-wizard__field">
              <label className="myshop-wizard__label" htmlFor="wizard-store-name">
                Nome da loja
              </label>
              <input
                ref={nameInputRef}
                id="wizard-store-name"
                className="myshop-wizard__input myshop-wizard__input--hero"
                value={form.name}
                placeholder="Ex.: Luanda Atelier"
                maxLength={40}
                autoComplete="off"
                aria-invalid={Boolean(nameConflict)}
                onChange={(e) => handleNameChange(e.target.value)}
              />
              <div className="myshop-wizard__help">
                {nameConflict ? (
                  <span className="is-error">Já tens uma loja chamada “{cleanedName}”.</span>
                ) : cleanedName.length === 1 ? (
                  <span className="is-error">Usa pelo menos 2 caracteres.</span>
                ) : (
                  <span>Curto, fácil de lembrar e de escrever.</span>
                )}
                <span className="myshop-wizard__count">{form.name.length}/40</span>
              </div>
            </div>

            <div className="myshop-wizard__field">
              <span className="myshop-wizard__label">O que vais vender?</span>
              <div className="myshop-wizard__tiles" role="radiogroup" aria-label="Segmento do negócio">
                {STORE_CATEGORIES.map((category) => {
                  const active = form.category === category.id
                  const Icon = category.icon
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      title={category.hint}
                      className={cn("myshop-wizard__tile", active && "is-active")}
                      onClick={() => update({ category: category.id })}
                    >
                      <span className="myshop-wizard__tile-icon">
                        <Icon width={18} height={18} />
                      </span>
                      <span className="myshop-wizard__tile-label">{category.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="myshop-wizard__field">
              <label className="myshop-wizard__label" htmlFor="wizard-store-tagline">
                Frase de apresentação <span className="myshop-wizard__optional">opcional</span>
              </label>
              <textarea
                id="wizard-store-tagline"
                className="myshop-wizard__input myshop-wizard__textarea"
                value={form.tagline}
                maxLength={120}
                rows={2}
                placeholder="Ex.: Moda contemporânea com entrega em Luanda."
                onChange={(e) => update({ tagline: e.target.value })}
              />
              <div className="myshop-wizard__help">
                <span>Aparece no tema como descrição da marca.</span>
                <span className="myshop-wizard__count">{form.tagline.length}/120</span>
              </div>
            </div>
          </>
        )

      case 1:
        return (
          <>
            <StepHeading
              eyebrow="Passo 2 de 5"
              title="Onde vão encontrar a tua loja?"
              lead="Escolhe o endereço público. O subdomínio MyShop fica pronto de imediato; um domínio próprio precisa de DNS configurado."
            />

            <div className="myshop-wizard__segmented" role="radiogroup" aria-label="Tipo de domínio">
              {(
                [
                  { id: "myshop", label: "Subdomínio MyShop", icon: Store },
                  { id: "custom", label: "Domínio próprio", icon: Globe2 },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon
                const active = domainMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={cn("myshop-wizard__segment", active && "is-active")}
                    onClick={() => setDomainMode(opt.id)}
                  >
                    <Icon width={15} height={15} />
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <div className="myshop-wizard__field">
              <div className="myshop-wizard__label-row">
                <label className="myshop-wizard__label" htmlFor="wizard-store-slug">
                  Identificador da loja
                </label>
                {slugTouched && (
                  <button
                    type="button"
                    className="myshop-wizard__link"
                    onClick={() => {
                      setSlugTouched(false)
                      update({ slug: slugifyAdminInput(form.name) })
                    }}
                  >
                    <RefreshCw width={12} height={12} />
                    Gerar do nome
                  </button>
                )}
              </div>
              <div className={cn("myshop-wizard__affix", domainMode === "myshop" && "has-suffix")}>
                <input
                  id="wizard-store-slug"
                  className="myshop-wizard__input myshop-wizard__input--mono"
                  value={form.slug}
                  placeholder="luanda-atelier"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(form.slug && (!slugValidation.valid || slugConflict))}
                  onChange={(e) => {
                    setSlugTouched(true)
                    update({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })
                  }}
                />
                {domainMode === "myshop" && (
                  <span className="myshop-wizard__suffix">{MYSHOP_SUFFIX}</span>
                )}
              </div>
              <div className="myshop-wizard__help">
                {form.slug && !slugValidation.valid ? (
                  <span className="is-error">{slugValidation.reason}</span>
                ) : slugConflict ? (
                  <span className="is-error">Já usas “{slug}” noutra loja.</span>
                ) : slugValidation.valid ? (
                  <span className="is-ok">
                    <Check width={13} height={13} /> Livre entre as tuas lojas
                  </span>
                ) : (
                  <span>Só minúsculas, números e hífens.</span>
                )}
              </div>
            </div>

            {domainMode === "custom" && (
              <div className="myshop-wizard__field">
                <label className="myshop-wizard__label" htmlFor="wizard-store-domain">
                  Domínio
                </label>
                <input
                  id="wizard-store-domain"
                  className="myshop-wizard__input myshop-wizard__input--mono"
                  value={form.custom_domain}
                  placeholder="www.aminhaloja.ao"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(form.custom_domain && (!domainValid || domainConflict))}
                  onChange={(e) => update({ custom_domain: e.target.value.trim().toLowerCase() })}
                />
                <div className="myshop-wizard__help">
                  {form.custom_domain && !domainValid ? (
                    <span className="is-error">Indica só o domínio, sem http:// nem caminhos.</span>
                  ) : domainConflict ? (
                    <span className="is-error">Este domínio já está ligado a outra loja.</span>
                  ) : (
                    <span>Depois de criar, aponta o DNS do domínio para a MyShop.</span>
                  )}
                </div>
              </div>
            )}

            <div className="myshop-wizard__url-card" aria-live="polite">
              <span className="myshop-wizard__url-icon">
                <Lock width={14} height={14} />
              </span>
              <span className="myshop-wizard__url-text">
                <span className="myshop-wizard__url-main">https://{previewDomain}</span>
                <span className="myshop-wizard__url-sub">
                  Rota interna /{previewSlug}/{form.default_country_code}
                </span>
              </span>
            </div>
          </>
        )

      case 2:
        return (
          <>
            <StepHeading
              eyebrow="Passo 3 de 5"
              title="Para onde vais vender primeiro?"
              lead="Define o país e a moeda principais. Podes abrir mais mercados depois em Mercados."
            />
            <div className="myshop-wizard__markets" role="radiogroup" aria-label="Mercado principal">
              {MARKETS.map((market) => {
                const active = form.default_country_code === market.code
                return (
                  <button
                    key={market.code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={cn("myshop-wizard__market", active && "is-active")}
                    onClick={() => update({ default_country_code: market.code })}
                  >
                    <span className="myshop-wizard__market-code">{market.code.toUpperCase()}</span>
                    <span className="myshop-wizard__market-text">
                      <span className="myshop-wizard__market-name">{market.label}</span>
                      <span className="myshop-wizard__market-note">
                        {market.note} · {market.currency}
                      </span>
                    </span>
                    <span className="myshop-wizard__market-symbol">{market.symbol}</span>
                    <span className="myshop-wizard__radio" aria-hidden="true" />
                  </button>
                )
              })}
            </div>
          </>
        )

      case 3:
        return (
          <>
            <StepHeading
              eyebrow="Passo 4 de 5"
              title="Escolhe o visual de partida"
              lead="Cada tema tem a sua identidade. Tudo — cores, letras e secções — pode ser personalizado no editor."
            />
            {themesQuery.isLoading ? (
              <div className="myshop-wizard__themes">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="myshop-wizard__theme is-loading" aria-hidden="true">
                    <span className="myshop-wizard__theme-cover myshop-skeleton" />
                    <span className="myshop-skeleton myshop-skeleton--line" />
                  </div>
                ))}
              </div>
            ) : publishedThemes.length === 0 ? (
              <div className="myshop-wizard__notice">
                <Palette width={16} height={16} />
                <span>Será instalado o tema padrão do sistema. Podes trocá-lo depois em Temas.</span>
              </div>
            ) : (
              <div className="myshop-wizard__themes" role="radiogroup" aria-label="Tema inicial">
                {publishedThemes.map((theme) => {
                  const active = form.theme_id === theme.theme_id
                  const tokens = theme.default_settings?.tokens
                  const cover = resolveBundledAdminAssetUrl(`/images/themes/${theme.theme_id}.jpg`)
                  return (
                    <button
                      key={`${theme.theme_id}-${theme.version}`}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={cn("myshop-wizard__theme", active && "is-active")}
                      onClick={() =>
                        update({ theme_id: theme.theme_id, theme_version: theme.version })
                      }
                    >
                      <span
                        className="myshop-wizard__theme-cover"
                        style={{ backgroundColor: tokens?.bg_canvas || "#f4f4f4" }}
                      >
                        {cover && (
                          <img
                            src={cover}
                            alt=""
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = "none"
                            }}
                          />
                        )}
                        {active && (
                          <span className="myshop-wizard__theme-check">
                            <Check width={13} height={13} />
                          </span>
                        )}
                      </span>
                      <span className="myshop-wizard__theme-body">
                        <span className="myshop-wizard__theme-name">{theme.name}</span>
                        <span className="myshop-wizard__swatches" aria-hidden="true">
                          {[tokens?.bg_canvas, tokens?.fg_primary, tokens?.accent_primary]
                            .filter(Boolean)
                            .map((c, i) => (
                              <span key={i} style={{ backgroundColor: c }} />
                            ))}
                        </span>
                      </span>
                      <span className="myshop-wizard__theme-meta">
                        <span>{FONT_LABELS[tokens?.font_pair ?? ""] ?? "Tipografia do tema"}</span>
                        <span>{radiusLabel(tokens?.border_radius_px)}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )

      case 4:
      default: {
        const rows: Array<{ label: string; value: string; mono?: boolean; edit: WizardStep }> = [
          { label: "Nome", value: cleanedName, edit: 0 },
          { label: "Segmento", value: selectedCategory.label, edit: 0 },
          { label: "Endereço", value: previewDomain, mono: true, edit: 1 },
          {
            label: "Mercado",
            value: `${selectedMarket.label} · ${selectedMarket.currency} (${selectedMarket.symbol})`,
            edit: 2,
          },
          {
            label: "Tema",
            value: selectedTheme ? selectedTheme.name : "Tema padrão",
            edit: 3,
          },
        ]
        return (
          <>
            <StepHeading
              eyebrow="Passo 5 de 5"
              title={isSubmitting ? "A preparar a tua loja…" : "Tudo pronto para criar"}
              lead={
                isSubmitting
                  ? "Isto demora só alguns segundos. Não feches esta janela."
                  : "Revê os detalhes. Cada loja tem produtos, clientes e media totalmente separados das outras."
              }
            />

            {isSubmitting ? (
              <ol className="myshop-wizard__provision" aria-live="polite">
                {PROVISION_STEPS.map((label, i) => {
                  const done = i < provisionTick
                  const current = i === provisionTick
                  return (
                    <li
                      key={label}
                      className={cn(done && "is-done", current && "is-current")}
                    >
                      <span className="myshop-wizard__provision-dot">
                        {done ? (
                          <Check width={12} height={12} />
                        ) : current ? (
                          <Loader width={13} height={13} className="myshop-wizard__spin" />
                        ) : null}
                      </span>
                      {label}
                    </li>
                  )
                })}
              </ol>
            ) : (
              <>
                <dl className="myshop-wizard__summary">
                  {rows.map((row) => (
                    <div key={row.label} className="myshop-wizard__summary-row">
                      <dt>{row.label}</dt>
                      <dd className={cn(row.mono && "is-mono")}>{row.value}</dd>
                      <button
                        type="button"
                        className="myshop-wizard__icon-btn"
                        aria-label={`Editar ${row.label.toLowerCase()}`}
                        title="Editar"
                        onClick={() => goTo(row.edit)}
                      >
                        <Pencil width={14} height={14} />
                      </button>
                    </div>
                  ))}
                </dl>

                <div className="myshop-wizard__isolation">
                  <ShieldCheck width={16} height={16} />
                  <span>
                    Canal de vendas, SKUs, tags, coleções, clientes e media exclusivos desta loja.
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={openAfterCreate}
                  className="myshop-wizard__toggle"
                  onClick={() => setOpenAfterCreate((v) => !v)}
                >
                  <span>
                    <span className="myshop-wizard__toggle-title">Abrir a loja depois de criar</span>
                    <span className="myshop-wizard__toggle-sub">
                      Passa a ser a loja ativa no painel.
                    </span>
                  </span>
                  <span className={cn("myshop-wizard__switch", openAfterCreate && "is-on")} aria-hidden="true" />
                </button>
              </>
            )}
          </>
        )
      }
    }
  }

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) onOpenChange(nextOpen)
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          className="myshop-wizard"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            window.requestAnimationFrame(() => nameInputRef.current?.focus())
          }}
        >
          <DialogPrimitive.Title className="sr-only">Criar nova loja</DialogPrimitive.Title>

          {/* ------------------------------ form pane ------------------------------ */}
          <div className="myshop-wizard__pane" onKeyDown={onFormKeyDown}>
            <header className="myshop-wizard__top">
              <span className="myshop-wizard__brand">
                <span className="myshop-wizard__brand-mark" aria-hidden="true">
                  <img src={ADMIN_LOGO_URL} alt="" width={18} height={18} />
                </span>
                <span>Nova loja</span>
              </span>
              <DialogPrimitive.Close
                className="myshop-wizard__icon-btn"
                aria-label="Fechar"
                title="Fechar (Esc)"
                disabled={isSubmitting}
              >
                <X width={16} height={16} />
              </DialogPrimitive.Close>
            </header>

            <nav className="myshop-wizard__steps" aria-label="Passos">
              {STEPS.map((item) => {
                const Icon = item.icon
                const reachable = canReach(item.id)
                const done = item.id < step && stepValid[item.id]
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!reachable || isSubmitting}
                    aria-current={item.id === step ? "step" : undefined}
                    className={cn(
                      "myshop-wizard__step",
                      item.id === step && "is-active",
                      done && "is-done"
                    )}
                    onClick={() => goTo(item.id)}
                  >
                    <span className="myshop-wizard__step-bar" />
                    <span className="myshop-wizard__step-label">
                      {done ? <Check width={12} height={12} /> : <Icon width={12} height={12} />}
                      {item.label}
                    </span>
                  </button>
                )
              })}
            </nav>

            <div
              key={step}
              className={cn(
                "myshop-wizard__body",
                direction === "back" && "is-back"
              )}
            >
              {renderStep()}
            </div>

            <footer className="myshop-wizard__foot">
              {step > 0 ? (
                <button
                  type="button"
                  className="myshop-wizard__btn myshop-wizard__btn--ghost"
                  disabled={isSubmitting}
                  onClick={back}
                >
                  <ArrowLeft width={15} height={15} />
                  Voltar
                </button>
              ) : (
                <DialogPrimitive.Close className="myshop-wizard__btn myshop-wizard__btn--ghost">
                  Cancelar
                </DialogPrimitive.Close>
              )}
              <span className="myshop-wizard__hint" aria-hidden="true">
                <kbd>Enter</kbd> para continuar
              </span>
              <button
                type="button"
                className="myshop-wizard__btn myshop-wizard__btn--primary"
                disabled={!stepValid[step] || isSubmitting}
                onClick={next}
              >
                {step === 4 ? (
                  isSubmitting ? (
                    <>
                      <Loader width={15} height={15} className="myshop-wizard__spin" />A criar…
                    </>
                  ) : (
                    <>
                      <Sparkles width={15} height={15} />
                      Criar loja
                    </>
                  )
                ) : (
                  <>
                    Continuar
                    <ArrowRight width={15} height={15} />
                  </>
                )}
              </button>
            </footer>
          </div>

          {/* ------------------------------ preview stage ------------------------------ */}
          <section className="myshop-wizard__stage" aria-label="Pré-visualização da loja">
            <div className="myshop-wizard__stage-top">
              <span className="myshop-wizard__stage-title">
                <span className="myshop-wizard__live-dot" />
                Pré-visualização ao vivo
              </span>
              <div className="myshop-wizard__viewport" role="radiogroup" aria-label="Dispositivo">
                <button
                  type="button"
                  role="radio"
                  aria-checked={viewport === "desktop"}
                  aria-label="Computador"
                  title="Computador"
                  className={cn(viewport === "desktop" && "is-active")}
                  onClick={() => setViewport("desktop")}
                >
                  <Monitor width={15} height={15} />
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={viewport === "mobile"}
                  aria-label="Telemóvel"
                  title="Telemóvel"
                  className={cn(viewport === "mobile" && "is-active")}
                  onClick={() => setViewport("mobile")}
                >
                  <Smartphone width={15} height={15} />
                </button>
              </div>
            </div>

            <div className={cn("myshop-wizard__device", viewport === "mobile" && "is-mobile")}>
              <div className="myshop-wizard__chrome">
                <span className="myshop-wizard__dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="myshop-wizard__address">
                  <Lock width={11} height={11} />
                  {previewDomain}
                </span>
              </div>
              <div className="myshop-wizard__screen">
                {previewSettings ? (
                  <ScaledPreview settings={previewSettings} viewport={viewport} />
                ) : (
                  <div className="myshop-wizard__placeholder">
                    <span className="myshop-wizard__placeholder-mark">
                      {previewName.slice(0, 1).toUpperCase()}
                    </span>
                    <strong>{previewName}</strong>
                    <span>
                      {themesQuery.isLoading
                        ? "A carregar o tema…"
                        : "A pré-visualização aparece quando houver um tema publicado."}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="myshop-wizard__stage-meta">
              <span>{selectedTheme?.name ?? "Tema padrão"}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedCategory.label}</span>
              <span aria-hidden="true">·</span>
              <span>
                {selectedMarket.label} ({selectedMarket.symbol})
              </span>
            </div>
          </section>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function StepHeading({ eyebrow, title, lead }: { eyebrow: string; title: string; lead: string }) {
  return (
    <div className="myshop-wizard__heading">
      <span className="myshop-wizard__eyebrow">{eyebrow}</span>
      <h2 className="myshop-wizard__title">{title}</h2>
      <p className="myshop-wizard__lead">{lead}</p>
    </div>
  )
}
