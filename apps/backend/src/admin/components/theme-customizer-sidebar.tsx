import { toast } from "@medusajs/ui"
import { useRef, useState } from "react"
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Palette,
  Plus,
  RefreshCw,
  Store,
  TextFont,
  Trash2,
  AlertCircle,
  Cursor,
  LayoutSection,
  RotateCcw,
} from "./icons"
import { sdk } from "../lib/client"
import { resolveBundledAdminAssetUrl } from "../lib/bundled-theme-assets"
import {
  readFileAsDataUrl,
  type ThemeSettingsShape,
  type ValidationReport,
} from "../lib/design-tokens"
import { compressImageFile } from "../lib/image-compressor"
import { createNextUniqueNavLink } from "../lib/resolve-admin-asset-url"
import {
  computeContrastRatioPreview,
  isSectionStructurallyLocked,
  isValidRelativeRouteInput,
  toggleThemeSectionEnabled,
  updateThemeSectionSettings,
  type AdminThemeSection,
} from "../lib/theme-editor-helpers"
import {
  TeAccordion,
  TeColor,
  TeGroup,
  TeImageField,
  TeInput,
  TeNote,
  TeRow,
  TeSegmented,
  TeSelect,
  TeSlider,
  TeStack,
  TeSwatches,
  TeSwitchRow,
  TeTextarea,
} from "./theme-editor/fields"
import type { CustomizerFocusSection } from "./theme-preview-canvas"
import { clearElementStyle, getEditableElement } from "../lib/theme-elements"

/** "theme" = all global settings as Shopify-style accordions. */
export type SidebarMode = "sections" | "brand" | "palette" | "theme"

type ThemeCustomizerSidebarProps = {
  mode: SidebarMode
  onModeChange: (mode: SidebarMode) => void
  focusSection: CustomizerFocusSection
  onFocusSectionChange: (section: CustomizerFocusSection) => void
  settings: ThemeSettingsShape
  sections: AdminThemeSection[]
  onChange: (next: ThemeSettingsShape) => void
  onSectionsChange: (next: AdminThemeSection[]) => void
  storeSlug?: string
  auditReport: ValidationReport | null
  onRevalidate: () => void
  revalidating?: boolean
  /** Kept for API compatibility: the panel chrome now lives in the shell. */
  headerHidden?: boolean
  sectionListHidden?: boolean
}

type UploadResponse = { ok: boolean; url: string; provider: string }
type Tokens = ThemeSettingsShape["tokens"]
type ColorKey = Exclude<keyof Tokens, "border_radius_px" | "font_pair">

const COLOR_GROUPS: ReadonlyArray<{ title: string; fields: ReadonlyArray<[ColorKey, string]> }> = [
  {
    title: "Fundos",
    fields: [
      ["bg_canvas", "Página"],
      ["bg_surface", "Cartões"],
      ["bg_subtle", "Suave"],
      ["border_subtle", "Bordas"],
    ],
  },
  {
    title: "Texto",
    fields: [
      ["fg_primary", "Principal"],
      ["fg_muted", "Secundário"],
    ],
  },
  {
    title: "Botões e destaque",
    fields: [
      ["accent_primary", "Acento"],
      ["accent_hover", "Acento (hover)"],
      ["accent_soft", "Acento suave"],
      ["accent_foreground", "Texto do botão"],
    ],
  },
  {
    title: "Barra de anúncios",
    fields: [
      ["announcement_bg", "Fundo"],
      ["announcement_fg", "Texto"],
    ],
  },
]

const SWATCH_KEYS: ReadonlyArray<[ColorKey, string]> = [
  ["bg_canvas", "Página"],
  ["fg_primary", "Texto principal"],
  ["accent_primary", "Acento"],
  ["bg_subtle", "Fundo suave"],
  ["announcement_bg", "Anúncio"],
]

const FONT_OPTIONS = [
  { value: "plus-jakarta-dm", label: "Plus Jakarta + DM Sans" },
  { value: "outfit-dm", label: "Outfit + DM Sans" },
  { value: "playfair-source", label: "Playfair + Source Serif" },
] as const

const FONT_PREVIEW: Record<string, string> = {
  "plus-jakarta-dm": "'Plus Jakarta Sans', Inter, system-ui, sans-serif",
  "outfit-dm": "'Outfit', Inter, system-ui, sans-serif",
  "playfair-source": "'Playfair Display', Georgia, serif",
}

const routeError = (href?: string) =>
  href && !isValidRelativeRouteInput(href) ? "Use uma rota relativa iniciada por “/” (ex.: /store)." : null

export const ThemeCustomizerSidebar = ({
  mode,
  focusSection,
  settings,
  sections,
  onChange,
  onSectionsChange,
  storeSlug,
  auditReport,
  onRevalidate,
  revalidating,
}: ThemeCustomizerSidebarProps) => {
  const [uploadingTarget, setUploadingTarget] = useState<"logo" | "hero" | "editorial" | null>(null)
  const [openPanel, setOpenPanel] = useState<string | null>(mode === "palette" ? "palette" : "brand")
  const storeSlugRef = useRef(storeSlug)
  storeSlugRef.current = storeSlug

  const set = <K extends keyof ThemeSettingsShape>(key: K, patch: Partial<ThemeSettingsShape[K]>) =>
    onChange({ ...settings, [key]: { ...settings[key], ...patch } })
  const setToken = (key: keyof Tokens, value: Tokens[keyof Tokens]) =>
    onChange({ ...settings, tokens: { ...settings.tokens, [key]: value } })

  const handleUploadAsset = async (target: "logo" | "hero" | "editorial", file: File | null) => {
    if (!file) return
    if (!storeSlug) {
      toast.error("Selecione uma loja antes de enviar imagens.")
      return
    }
    const uploadStoreSlug = storeSlug
    setUploadingTarget(target)
    try {
      const preset = target === "logo" ? "logo" : "banner"
      const optimized = await compressImageFile(file, preset)
      const folder = target === "logo" ? "brand" : target === "hero" ? "hero" : "editorial"
      const semanticPrefix = target === "logo" ? "logo" : target === "hero" ? "hero" : "editorial"
      const extMatch = optimized.name.match(/\.[a-z0-9]+$/i)
      const semanticFilename = `${semanticPrefix}${extMatch ? extMatch[0].toLowerCase() : ".webp"}`
      let uploadedUrl: string | null = null
      let uploadedProvider = "local"

      try {
        const presignRes = await sdk.client.fetch<{
          mode: "direct" | "fallback-server"
          provider: "tigris" | "local"
          uploads: Array<{
            uploadUrl: string
            publicUrl: string
            headers: Record<string, string>
          }>
        }>("/admin/mystore/uploads/presign", {
          method: "POST",
          body: {
            store_slug: uploadStoreSlug,
            folder,
            visibility: "public",
            files: [
              {
                filename: semanticFilename,
                mime_type: optimized.type || "image/webp",
                size_bytes: optimized.size,
              },
            ],
          },
        })
        const signed = presignRes?.mode === "direct" ? presignRes.uploads?.[0] : undefined
        if (signed) {
          const putRes = await fetch(signed.uploadUrl, {
            method: "PUT",
            headers: signed.headers,
            body: optimized,
          })
          if (!putRes.ok) {
            throw new Error(`Falha ao enviar para Tigris (${putRes.status}).`)
          }
          uploadedUrl = signed.publicUrl
          uploadedProvider = "tigris"
        }
      } catch (err) {
        console.warn(
          "[ThemeCustomizer] Upload direto Tigris falhou (a usar fallback pelo servidor):",
          err instanceof Error ? err.message : err
        )
      }

      if (!uploadedUrl) {
        const dataUrl = await readFileAsDataUrl(optimized)
        const res = await sdk.client.fetch<UploadResponse>("/admin/mystore/uploads", {
          method: "POST",
          body: {
            filename: semanticFilename,
            mime_type: optimized.type || "image/webp",
            content_base64: dataUrl,
            store_slug: uploadStoreSlug,
            folder,
          },
        })
        uploadedUrl = res.url
        uploadedProvider = res.provider
      }

      if (storeSlugRef.current !== uploadStoreSlug) {
        toast.error("A loja mudou durante o envio; a imagem não foi aplicada.")
        return
      }
      if (target === "logo") set("brand", { logo_url: uploadedUrl })
      else if (target === "hero") set("hero", { image_url: uploadedUrl })
      else set("editorial", { image_url: uploadedUrl })
      toast.success(
        uploadedProvider === "tigris"
          ? "Imagem enviada para Tigris Storage e aplicada ao rascunho."
          : "Imagem guardada e aplicada ao rascunho."
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao carregar imagem para a loja.")
    } finally {
      setUploadingTarget(null)
    }
  }

  const activeSectionKey = focusSection === "all" ? "hero" : focusSection
  const heroSection = sections.find((s) => s.type === "hero_banner")
  const featuredSection = sections.find((s) => s.type === "featured_collections")
  const storySection = sections.find((s) => s.type === "brand_story")

  const contrastRows = [
    { label: "Texto principal / página", ratio: computeContrastRatioPreview(settings.tokens.fg_primary, settings.tokens.bg_canvas) },
    { label: "Texto do botão / acento", ratio: computeContrastRatioPreview(settings.tokens.accent_foreground, settings.tokens.accent_primary) },
    { label: "Barra de anúncios", ratio: computeContrastRatioPreview(settings.tokens.announcement_fg, settings.tokens.announcement_bg) },
  ]

  const preview = (url?: string | null) => resolveBundledAdminAssetUrl(url) || null

  const sectionText = (section: AdminThemeSection | undefined, key: string) => {
    const value = section?.settings?.[key]
    return typeof value === "string" ? value : ""
  }
  const patchSection = (section: AdminThemeSection | undefined, patch: Record<string, unknown>) => {
    if (!section) return
    onSectionsChange(updateThemeSectionSettings(sections, section.id, patch))
  }
  const customizedElements = Object.keys(settings.elements ?? {})
    .map((key) => getEditableElement(key))
    .filter((def): def is NonNullable<ReturnType<typeof getEditableElement>> => Boolean(def))

  /* ------------------------------------------------------------------ */
  /* Section settings                                                    */
  /* ------------------------------------------------------------------ */
  if (mode === "sections") {
    return (
      <div className="te-fields">
        {activeSectionKey === "announcement" && (
          <>
            <TeGroup>
              <TeSwitchRow
                label="Mostrar barra de anúncios"
                hint="Faixa no topo, acima do cabeçalho."
                checked={settings.announcement.enabled}
                onCheckedChange={(enabled) => set("announcement", { enabled })}
              />
            </TeGroup>
            <TeGroup title="Conteúdo">
              <TeStack label="Mensagem">
                <TeInput value={settings.announcement.text} onChange={(e) => set("announcement", { text: e.target.value })} />
              </TeStack>
              <TeStack label="Etiqueta" hint="Opcional. Ex.: Envio Angola">
                <TeInput value={settings.announcement.badge ?? ""} placeholder="Ex.: Envio Angola" onChange={(e) => set("announcement", { badge: e.target.value })} />
              </TeStack>
              <TeStack label="Link" error={routeError(settings.announcement.href)}>
                <TeInput value={settings.announcement.href ?? ""} placeholder="/store" onChange={(e) => set("announcement", { href: e.target.value })} />
              </TeStack>
            </TeGroup>
            <TeGroup title="Aparência">
              <TeRow label="Cor de fundo">
                <TeColor label="Cor de fundo do anúncio" value={settings.tokens.announcement_bg} onChange={(v) => setToken("announcement_bg", v)} />
              </TeRow>
              <TeRow label="Cor do texto">
                <TeColor label="Cor do texto do anúncio" value={settings.tokens.announcement_fg} onChange={(v) => setToken("announcement_fg", v)} />
              </TeRow>
            </TeGroup>
          </>
        )}

        {activeSectionKey === "header" && (
          <>
            <TeGroup>
              <TeSwitchRow
                label="Barra de pesquisa"
                hint="Mostra o campo de pesquisa no cabeçalho."
                checked={settings.header.show_search}
                onCheckedChange={(show_search) => set("header", { show_search })}
              />
            </TeGroup>
            <TeGroup title="Menu de navegação">
              <p className="te-row__hint te-row__hint--flush">Entre 3 e 5 links.</p>
              <div className="te-links">
                {settings.header.nav_links.map((link, idx) => {
                  const update = (patch: Partial<typeof link>) => {
                    const next = [...settings.header.nav_links]
                    next[idx] = { ...link, ...patch }
                    set("header", { nav_links: next })
                  }
                  return (
                    <div key={idx} className="te-links__item">
                      <div className="te-links__fields">
                        <TeInput value={link.label} placeholder="Etiqueta" aria-label={`Etiqueta do link ${idx + 1}`} onChange={(e) => update({ label: e.target.value })} />
                        <TeInput value={link.href} placeholder="/store" aria-label={`Rota do link ${idx + 1}`} onChange={(e) => update({ href: e.target.value })} />
                      </div>
                      {settings.header.nav_links.length > 3 && (
                        <button
                          type="button"
                          className="te-icon-btn te-icon-btn--danger"
                          aria-label={`Remover link ${link.label}`}
                          onClick={() => set("header", { nav_links: settings.header.nav_links.filter((_, i) => i !== idx) })}
                        >
                          <Trash2 width={16} height={16} />
                        </button>
                      )}
                      {routeError(link.href) && <p className="te-row__error">A rota deve começar por “/”.</p>}
                    </div>
                  )
                })}
              </div>
              {settings.header.nav_links.length < 5 && (
                <button
                  type="button"
                  className="te-add-link"
                  onClick={() => set("header", { nav_links: [...settings.header.nav_links, createNextUniqueNavLink(settings.header.nav_links)] })}
                >
                  <Plus width={16} height={16} />
                  Adicionar link
                </button>
              )}
            </TeGroup>
          </>
        )}

        {activeSectionKey === "hero" && (
          <>
            <TeGroup>
              <TeNote>Secção protegida: o Hero fica sempre na 1.ª posição da página.</TeNote>
            </TeGroup>
            <TeGroup title="Layout">
              <TeRow label="Variante">
                <TeSelect
                  ariaLabel="Variante do Hero"
                  value={settings.hero.layout_variant}
                  options={[
                    { value: "full_bleed", label: "Imagem inteira" },
                    { value: "ribbon_card", label: "Cartão" },
                    { value: "split_showcase", label: "Dividido" },
                  ]}
                  onChange={(layout_variant) => set("hero", { layout_variant })}
                />
              </TeRow>
              <TeRow label="Altura">
                <TeSegmented
                  ariaLabel="Densidade vertical"
                  value={String(heroSection?.settings?.density ?? "spacious") as "spacious" | "compact"}
                  options={[
                    { value: "compact", label: "Compacto" },
                    { value: "spacious", label: "Espaçoso" },
                  ]}
                  onChange={(density) => heroSection && onSectionsChange(updateThemeSectionSettings(sections, heroSection.id, { density }))}
                />
              </TeRow>
            </TeGroup>
            <TeGroup title="Conteúdo">
              <TeStack label="Título">
                <TeInput value={settings.hero.headline} onChange={(e) => set("hero", { headline: e.target.value })} />
              </TeStack>
              <TeStack label="Subtítulo">
                <TeTextarea rows={3} value={settings.hero.subheadline} onChange={(e) => set("hero", { subheadline: e.target.value })} />
              </TeStack>
              <div className="te-grid-2">
                <TeStack label="Sobretítulo">
                  <TeInput value={settings.hero.eyebrow} onChange={(e) => set("hero", { eyebrow: e.target.value })} />
                </TeStack>
                <TeStack label="Etiqueta">
                  <TeInput value={settings.hero.badge ?? ""} placeholder="Ex.: Envio 24h" onChange={(e) => set("hero", { badge: e.target.value })} />
                </TeStack>
              </div>
            </TeGroup>
            <TeGroup title="Botão">
              <div className="te-grid-2">
                <TeStack label="Texto">
                  <TeInput value={settings.hero.cta_label} onChange={(e) => set("hero", { cta_label: e.target.value })} />
                </TeStack>
                <TeStack label="Link" error={routeError(settings.hero.cta_href)}>
                  <TeInput value={settings.hero.cta_href} placeholder="/store" onChange={(e) => set("hero", { cta_href: e.target.value })} />
                </TeStack>
              </div>
            </TeGroup>
            <TeGroup title="Mídia">
              <TeImageField
                label="Imagem"
                value={settings.hero.image_url}
                preview={preview(settings.hero.image_url)}
                uploading={uploadingTarget === "hero"}
                onChange={(image_url) => set("hero", { image_url })}
                onUpload={(file) => handleUploadAsset("hero", file)}
              />
            </TeGroup>
          </>
        )}

        {activeSectionKey === "catalog" && (
          <>
            <TeGroup>
              <TeNote>Mostra os produtos publicados da loja. Ocupa sempre a 2.ª posição da página inicial.</TeNote>
            </TeGroup>
            <TeGroup title="Conteúdo">
              <TeStack label="Sobretítulo" hint="Opcional">
                <TeInput maxLength={40} value={sectionText(featuredSection, "eyebrow")} onChange={(e) => patchSection(featuredSection, { eyebrow: e.target.value })} />
              </TeStack>
              <TeStack label="Título">
                <TeInput maxLength={64} value={sectionText(featuredSection, "title")} placeholder="Produtos em destaque" onChange={(e) => patchSection(featuredSection, { title: e.target.value })} />
              </TeStack>
              <TeStack label="Descrição" hint="Opcional">
                <TeTextarea rows={2} maxLength={140} value={sectionText(featuredSection, "subtitle")} onChange={(e) => patchSection(featuredSection, { subtitle: e.target.value })} />
              </TeStack>
              <TeStack label="Texto do link">
                <TeInput maxLength={24} value={sectionText(featuredSection, "cta_label")} placeholder="Ver tudo" onChange={(e) => patchSection(featuredSection, { cta_label: e.target.value })} />
              </TeStack>
            </TeGroup>
            <TeGroup title="Layout">
              <TeRow label="Produtos">
                <TeSelect
                  ariaLabel="Produtos visíveis"
                  value={String(Math.min(8, Math.max(2, Number(featuredSection?.settings?.max_collections ?? 3))))}
                  options={[
                    { value: "3", label: "3 produtos" },
                    { value: "4", label: "4 produtos" },
                    { value: "6", label: "6 produtos" },
                    { value: "8", label: "8 produtos" },
                  ]}
                  onChange={(v) => featuredSection && onSectionsChange(updateThemeSectionSettings(sections, featuredSection.id, { max_collections: Number(v) }))}
                />
              </TeRow>
              <TeRow label="Colunas">
                <TeSegmented
                  ariaLabel="Colunas no computador"
                  value={(Number(featuredSection?.settings?.columns ?? 3) === 4 ? "4" : "3") as "3" | "4"}
                  options={[
                    { value: "3", label: "3" },
                    { value: "4", label: "4" },
                  ]}
                  onChange={(v) => featuredSection && onSectionsChange(updateThemeSectionSettings(sections, featuredSection.id, { columns: Number(v) }))}
                />
              </TeRow>
            </TeGroup>
            <TeGroup title="Aparência">
              <TeRow label="Raio do canto">
                <TeSlider ariaLabel="Raio do canto" min={0} max={16} step={2} value={settings.tokens.border_radius_px} onChange={(v) => setToken("border_radius_px", v)} />
              </TeRow>
            </TeGroup>
          </>
        )}

        {activeSectionKey === "editorial" && (
          <>
            {storySection && !isSectionStructurallyLocked(storySection.type) && (
              <TeGroup>
                <TeSwitchRow
                  label="Mostrar na página inicial"
                  hint="Pode ocultar esta secção sem afetar a publicação."
                  checked={storySection.enabled}
                  onCheckedChange={(checked) => onSectionsChange(toggleThemeSectionEnabled(sections, storySection.id, checked))}
                />
              </TeGroup>
            )}
            <TeGroup title="Layout">
              <TeRow label="Alinhamento">
                <TeSegmented
                  ariaLabel="Alinhamento da secção"
                  value={String(storySection?.settings?.alignment ?? "split") as "split" | "centered"}
                  options={[
                    { value: "split", label: "Lado a lado" },
                    { value: "centered", label: "Centro" },
                  ]}
                  onChange={(alignment) => storySection && onSectionsChange(updateThemeSectionSettings(sections, storySection.id, { alignment }))}
                />
              </TeRow>
            </TeGroup>
            <TeGroup title="Conteúdo">
              <TeStack label="Sobretítulo" hint="Vazio mostra “Sobre a loja”">
                <TeInput maxLength={40} value={sectionText(storySection, "eyebrow")} onChange={(e) => patchSection(storySection, { eyebrow: e.target.value })} />
              </TeStack>
              <TeStack label="Título">
                <TeInput value={settings.editorial.title} onChange={(e) => set("editorial", { title: e.target.value })} />
              </TeStack>
              <TeStack label="Texto">
                <TeTextarea rows={4} value={settings.editorial.body} onChange={(e) => set("editorial", { body: e.target.value })} />
              </TeStack>
              <TeStack label="Texto do botão">
                <TeInput maxLength={32} value={sectionText(storySection, "cta_label")} placeholder="Explorar catálogo completo" onChange={(e) => patchSection(storySection, { cta_label: e.target.value })} />
              </TeStack>
            </TeGroup>
            <TeGroup title="Mídia">
              <TeImageField
                label="Imagem"
                value={settings.editorial.image_url}
                preview={preview(settings.editorial.image_url)}
                uploading={uploadingTarget === "editorial"}
                onChange={(image_url) => set("editorial", { image_url })}
                onUpload={(file) => handleUploadAsset("editorial", file)}
              />
            </TeGroup>
          </>
        )}

        {activeSectionKey === "footer" && (
          <>
            <TeGroup title="Conteúdo">
              <TeStack label="Titular dos direitos de autor">
                <TeInput value={settings.footer.copyright_owner} onChange={(e) => set("footer", { copyright_owner: e.target.value })} />
              </TeStack>
            </TeGroup>
            <TeGroup>
              <TeNote>A assinatura “Powered by Mindshop” é mantida automaticamente no rodapé.</TeNote>
            </TeGroup>
          </>
        )}

        {(activeSectionKey === "announcement" || (activeSectionKey === "editorial" && storySection && !isSectionStructurallyLocked(storySection.type))) && (
          <div className="te-danger-zone">
            {activeSectionKey === "announcement" ? (
              <button type="button" className="te-danger-btn" onClick={() => set("announcement", { enabled: !settings.announcement.enabled })}>
                {settings.announcement.enabled ? <EyeOff width={16} height={16} /> : <Eye width={16} height={16} />}
                {settings.announcement.enabled ? "Ocultar secção" : "Mostrar secção"}
              </button>
            ) : (
              storySection && (
                <button
                  type="button"
                  className="te-danger-btn"
                  onClick={() => onSectionsChange(toggleThemeSectionEnabled(sections, storySection.id, !storySection.enabled))}
                >
                  {storySection.enabled ? <EyeOff width={16} height={16} /> : <Eye width={16} height={16} />}
                  {storySection.enabled ? "Ocultar secção" : "Mostrar secção"}
                </button>
              )
            )}
          </div>
        )}
      </div>
    )
  }

  /* ------------------------------------------------------------------ */
  /* Theme settings (accordions)                                         */
  /* ------------------------------------------------------------------ */
  const toggle = (id: string) => setOpenPanel((cur) => (cur === id ? null : id))
  const failing = contrastRows.filter((r) => !r.ratio || r.ratio < 4.5).length

  return (
    <div className="te-accordions">
      <TeAccordion title="Logo e marca" icon={<Store width={18} height={18} />} open={openPanel === "brand"} onToggle={() => toggle("brand")}>
        <TeStack label="Nome da loja">
          <TeInput value={settings.brand.store_name} onChange={(e) => set("brand", { store_name: e.target.value })} />
        </TeStack>
        <TeStack label="Slogan">
          <TeInput value={settings.brand.tagline ?? ""} onChange={(e) => set("brand", { tagline: e.target.value })} />
        </TeStack>
        <TeImageField
          label="Logótipo"
          value={settings.brand.logo_url ?? ""}
          preview={preview(settings.brand.logo_url)}
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          uploading={uploadingTarget === "logo"}
          onChange={(v) => set("brand", { logo_url: v || null })}
          onUpload={(file) => handleUploadAsset("logo", file)}
        />
      </TeAccordion>

      <TeAccordion title="Paleta de cores" icon={<Palette width={18} height={18} />} open={openPanel === "palette"} onToggle={() => toggle("palette")}>
        <TeSwatches
          items={SWATCH_KEYS.map(([key, label]) => ({ key, label, value: String(settings.tokens[key]) }))}
          onChange={(key, value) => setToken(key as ColorKey, value)}
        />
        {COLOR_GROUPS.map((group) => (
          <div key={group.title} className="te-subgroup">
            <p className="te-subgroup__title">{group.title}</p>
            {group.fields.map(([key, label]) => (
              <TeRow key={key} label={label}>
                <TeColor label={`${group.title}: ${label}`} value={String(settings.tokens[key])} onChange={(v) => setToken(key, v)} />
              </TeRow>
            ))}
          </div>
        ))}
      </TeAccordion>

      <TeAccordion title="Tipografia" icon={<TextFont width={18} height={18} />} open={openPanel === "type"} onToggle={() => toggle("type")}>
        <TeRow label="Par de fontes">
          <TeSelect ariaLabel="Par tipográfico" value={settings.tokens.font_pair} options={FONT_OPTIONS} onChange={(v) => setToken("font_pair", v)} />
        </TeRow>
        <div className="te-type-preview" style={{ fontFamily: FONT_PREVIEW[settings.tokens.font_pair] }}>
          <span className="te-type-preview__big">Aa</span>
          <span className="te-type-preview__text">
            <strong>{settings.brand.store_name || "A sua loja"}</strong>
            <span>Títulos e texto com o par escolhido.</span>
          </span>
        </div>
      </TeAccordion>

      <TeAccordion title="Layout e forma" icon={<LayoutSection width={18} height={18} />} open={openPanel === "shape"} onToggle={() => toggle("shape")}>
        <TeRow label="Raio do canto">
          <TeSlider ariaLabel="Arredondamento global" min={0} max={16} step={2} value={settings.tokens.border_radius_px} onChange={(v) => setToken("border_radius_px", v)} />
        </TeRow>
        <TeRow label="Botões">
          <TeSegmented
            ariaLabel="Forma dos botões"
            value={settings.tokens.button_shape ?? "pill"}
            options={[
              { value: "pill", label: "Pílula" },
              { value: "rounded", label: "Cantos" },
            ]}
            onChange={(v) => setToken("button_shape", v)}
          />
        </TeRow>
        <TeRow label="Espaçamento">
          <TeSegmented
            ariaLabel="Espaço entre secções"
            value={settings.tokens.section_spacing ?? "comfortable"}
            options={[
              { value: "compact", label: "Compacto" },
              { value: "comfortable", label: "Normal" },
              { value: "spacious", label: "Amplo" },
            ]}
            onChange={(v) => setToken("section_spacing", v)}
          />
        </TeRow>
        <TeRow label="Largura">
          <TeSegmented
            ariaLabel="Largura do conteúdo"
            value={settings.tokens.content_width ?? "wide"}
            options={[
              { value: "normal", label: "Normal" },
              { value: "wide", label: "Larga" },
            ]}
            onChange={(v) => setToken("content_width", v)}
          />
        </TeRow>
        <div className="te-radius-preview" aria-hidden="true">
          <span style={{ borderRadius: settings.tokens.border_radius_px }} />
          <span style={{ borderRadius: settings.tokens.border_radius_px, background: settings.tokens.accent_primary }} />
        </div>
      </TeAccordion>

      <TeAccordion
        title={customizedElements.length ? `Elementos personalizados (${customizedElements.length})` : "Elementos personalizados"}
        icon={<Cursor width={18} height={18} />}
        open={openPanel === "elements"}
        onToggle={() => toggle("elements")}
      >
        {customizedElements.length === 0 ? (
          <p className="te-row__hint te-row__hint--flush">
            Clique num texto ou botão na pré-visualização para mudar a cor, a fonte, o tamanho ou o alinhamento. As alterações aparecem aqui.
          </p>
        ) : (
          <>
            <div className="te-checks">
              {customizedElements.map((def) => (
                <div key={def.key} className="te-checks__row">
                  <span>{def.label}</span>
                  <button
                    type="button"
                    className="te-icon-btn te-icon-btn--round"
                    aria-label={`Repor ${def.label}`}
                    title="Repor"
                    onClick={() => onChange(clearElementStyle(settings, def.key))}
                  >
                    <RotateCcw width={16} height={16} />
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="te-btn te-btn--secondary te-btn--block" onClick={() => onChange({ ...settings, elements: {} })}>
              <RotateCcw width={16} height={16} />
              Repor todos os elementos
            </button>
          </>
        )}
      </TeAccordion>

      <TeAccordion
        title="Contraste e acessibilidade"
        icon={failing ? <AlertCircle width={18} height={18} /> : <CheckCircle2 width={18} height={18} />}
        open={openPanel === "contrast"}
        onToggle={() => toggle("contrast")}
      >
        <div className="te-checks">
          {contrastRows.map((row) => {
            const ok = Boolean(row.ratio && row.ratio >= 4.5)
            return (
              <div key={row.label} className="te-checks__row">
                <span>{row.label}</span>
                <span className={`te-pill ${ok ? "te-pill--ok" : "te-pill--bad"}`}>{row.ratio ? `${row.ratio}:1` : "—"}</span>
              </div>
            )
          })}
        </div>
        {auditReport ? (
          <div className="te-checks">
            <div className="te-checks__row te-checks__row--head">
              <span>Auditoria do servidor</span>
              <span className={`te-pill ${auditReport.is_valid ? "te-pill--ok" : "te-pill--bad"}`}>{auditReport.score}%</span>
            </div>
            {auditReport.checks.map((chk) => (
              <div key={chk.code} className="te-checks__row te-checks__row--stack">
                <span className="te-checks__label">
                  {chk.label}
                  <span className={`te-pill ${chk.passed ? "te-pill--ok" : "te-pill--bad"}`}>{chk.passed ? "OK" : "Bloqueado"}</span>
                </span>
                <small>{chk.detail}</small>
              </div>
            ))}
          </div>
        ) : (
          <p className="te-row__hint te-row__hint--flush">Valide para correr todas as regras bloqueantes no servidor.</p>
        )}
        <button type="button" className="te-btn te-btn--secondary te-btn--block" disabled={revalidating} onClick={onRevalidate}>
          <RefreshCw width={16} height={16} className={revalidating ? "te-spin" : undefined} />
          {revalidating ? "A validar…" : "Validar WCAG"}
        </button>
      </TeAccordion>

      <p className="te-accordions__foot">As alterações aplicam-se a toda a loja.</p>
    </div>
  )
}
