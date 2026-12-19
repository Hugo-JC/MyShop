import {
  Image as ImageIcon,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Store,
  Trash2,
} from "lucide-react"
import {
  Alert,
  Badge,
  Button,
  Heading,
  Input,
  Label,
  Select,
  StatusBadge,
  Switch,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useState } from "react"
import { sdk } from "../lib/client"
import {
  readFileAsDataUrl,
  type ThemeSettingsShape,
  type ValidationReport,
} from "../lib/design-tokens"
import { createNextUniqueNavLink } from "../lib/resolve-admin-asset-url"
import {
  computeContrastRatioPreview,
  isSectionStructurallyLocked,
  isValidRelativeRouteInput,
  toggleThemeSectionEnabled,
  updateThemeSectionSettings,
  type AdminThemeSection,
} from "../lib/theme-editor-helpers"
import type { CustomizerFocusSection } from "./theme-preview-canvas"

export type SidebarMode = "sections" | "brand" | "palette"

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
  headerHidden?: boolean
  sectionListHidden?: boolean
}

type UploadResponse = {
  ok: boolean
  url: string
  provider: string
}

const SECTION_ITEMS: Array<{
  id: Exclude<CustomizerFocusSection, "all">
  label: string
  subtitle: string
  locked?: boolean
}> = [
  {
    id: "announcement",
    label: "Barra de Anúncio",
    subtitle: "Faixa promocional, badge e ligação",
  },
  {
    id: "header",
    label: "Cabeçalho 3 Zonas",
    subtitle: "Menu principal (3 a 5 links) e pesquisa",
  },
  {
    id: "hero",
    label: "Hero Principal",
    subtitle: "Variante, imagem, texto e botão CTA",
    locked: true,
  },
  {
    id: "catalog",
    label: "Coleções em Destaque",
    subtitle: "Colunas, limite de coleções e cantos",
    locked: true,
  },
  {
    id: "editorial",
    label: "História Editorial",
    subtitle: "Visibilidade, alinhamento, texto e imagem",
  },
  {
    id: "footer",
    label: "Rodapé",
    subtitle: "Titular de direitos de autor",
  },
]

const COLOR_TOKEN_FIELDS: ReadonlyArray<
  [keyof ThemeSettingsShape["tokens"], string]
> = [
  ["bg_canvas", "Fundo Canvas"],
  ["bg_surface", "Superfície Cartões"],
  ["bg_subtle", "Fundo Suave"],
  ["fg_primary", "Texto Principal"],
  ["fg_muted", "Texto Secundário"],
  ["accent_primary", "Acento / CTA"],
  ["accent_soft", "Fundo Acento Suave"],
  ["accent_foreground", "Texto Botão CTA"],
  ["announcement_bg", "Fundo Anúncio"],
  ["announcement_fg", "Texto Anúncio"],
]

export const ThemeCustomizerSidebar = ({
  mode,
  onModeChange,
  focusSection,
  onFocusSectionChange,
  settings,
  sections,
  onChange,
  onSectionsChange,
  storeSlug,
  auditReport,
  onRevalidate,
  revalidating,
  headerHidden = false,
  sectionListHidden = false,
}: ThemeCustomizerSidebarProps) => {
  const [uploadingTarget, setUploadingTarget] = useState<
    "logo" | "hero" | "editorial" | null
  >(null)

  const handleUploadAsset = async (
    target: "logo" | "hero" | "editorial",
    file: File | null
  ) => {
    if (!file) return
    setUploadingTarget(target)
    try {
      const dataUrl = await readFileAsDataUrl(file)
      const folder =
        target === "logo" ? "brand" : target === "hero" ? "hero" : "editorial"
      const res = await sdk.client.fetch<UploadResponse>(
        "/admin/mystore/uploads",
        {
          method: "POST",
          body: {
            filename: file.name,
            mime_type: file.type || "image/png",
            content_base64: dataUrl,
            store_slug: storeSlug || "shared",
            folder,
          },
        }
      )

      if (target === "logo") {
        onChange({
          ...settings,
          brand: { ...settings.brand, logo_url: res.url },
        })
      } else if (target === "hero") {
        onChange({
          ...settings,
          hero: { ...settings.hero, image_url: res.url },
        })
      } else {
        onChange({
          ...settings,
          editorial: { ...settings.editorial, image_url: res.url },
        })
      }

      toast.success(
        res.provider === "backblaze_b2"
          ? "Imagem enviada para Backblaze B2 e aplicada ao rascunho."
          : "Imagem guardada e aplicada ao rascunho."
      )
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Falha ao carregar imagem para a loja."
      )
    } finally {
      setUploadingTarget(null)
    }
  }

  const activeSectionKey = focusSection === "all" ? "hero" : focusSection
  const heroSection = sections.find((s) => s.type === "hero_banner")
  const featuredSection = sections.find(
    (s) => s.type === "featured_collections"
  )
  const storySection = sections.find((s) => s.type === "brand_story")

  const bodyContrast = computeContrastRatioPreview(
    settings.tokens.fg_primary,
    settings.tokens.bg_canvas
  )
  const ctaContrast = computeContrastRatioPreview(
    settings.tokens.accent_foreground,
    settings.tokens.accent_primary
  )
  const announcementContrast = computeContrastRatioPreview(
    settings.tokens.announcement_fg,
    settings.tokens.announcement_bg
  )

  return (
    <div className={headerHidden ? "divide-y divide-[var(--border-base)]" : "rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-base)] divide-y divide-[var(--border-base)]"}>
      {!headerHidden && (
        <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onModeChange("sections")}
            className={`txt-compact-small-plus inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition-colors ${
              mode === "sections"
                ? "bg-ui-bg-component text-ui-fg-base shadow-elevation-card-rest"
                : "text-ui-fg-subtle hover:text-ui-fg-base"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Secções
          </button>
          <button
            type="button"
            onClick={() => onModeChange("brand")}
            className={`txt-compact-small-plus inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition-colors ${
              mode === "brand"
                ? "bg-ui-bg-component text-ui-fg-base shadow-elevation-card-rest"
                : "text-ui-fg-subtle hover:text-ui-fg-base"
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            Marca
          </button>
          <button
            type="button"
            onClick={() => onModeChange("palette")}
            className={`txt-compact-small-plus inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition-colors ${
              mode === "palette"
                ? "bg-ui-bg-component text-ui-fg-base shadow-elevation-card-rest"
                : "text-ui-fg-subtle hover:text-ui-fg-base"
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            Cores
          </button>
        </div>

        {mode === "sections" && focusSection !== "all" && (
          <Button
            size="small"
            variant="secondary"
            onClick={() => onFocusSectionChange("all")}
          >
            Ver Todas
          </Button>
        )}
        </div>
      )}

      {mode === "sections" && (
        <div className="divide-y divide-[var(--border-base)]">
          {!sectionListHidden && (
            <div className="divide-y divide-[var(--border-base)]">
            {SECTION_ITEMS.map((item) => {
              const isSelected = activeSectionKey === item.id
              const isHidden =
                (item.id === "announcement" &&
                  !settings.announcement.enabled) ||
                (item.id === "editorial" &&
                  storySection &&
                  !storySection.enabled)

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onFocusSectionChange(item.id)}
                  className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors ${
                    isSelected
                      ? "bg-ui-bg-subtle text-ui-fg-base"
                      : "hover:bg-ui-bg-subtle-hover text-ui-fg-subtle"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="txt-compact-small-plus truncate">
                        {item.label}
                      </span>
                      {item.locked && (
                        <span
                          title="Ordem estrutural protegida"
                          className="text-ui-fg-muted inline-flex shrink-0"
                        >
                          <Lock className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <p className="txt-compact-xsmall text-ui-fg-muted truncate">
                      {item.subtitle}
                    </p>
                  </div>
                  <Badge size="2xsmall" color={isHidden ? "grey" : "green"}>
                    {isHidden ? "Oculta" : "Ativa"}
                  </Badge>
                </button>
              )
            })}
            </div>
          )}

          <div className="flex flex-col gap-3.5 p-4">
            {activeSectionKey === "announcement" && (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="txt-compact-small-plus">
                      Exibir barra de anúncio
                    </Label>
                    <Text size="xsmall" className="text-ui-fg-muted">
                      Faixa no topo acima do cabeçalho.
                    </Text>
                  </div>
                  <Switch
                    checked={settings.announcement.enabled}
                    onCheckedChange={(checked) =>
                      onChange({
                        ...settings,
                        announcement: {
                          ...settings.announcement,
                          enabled: checked,
                        },
                      })
                    }
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Etiqueta (opcional)</Label>
                  <Input
                    size="small"
                    placeholder="Ex: Envio Angola"
                    value={settings.announcement.badge ?? ""}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        announcement: {
                          ...settings.announcement,
                          badge: e.target.value,
                        },
                      })
                    }
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Mensagem do Anúncio</Label>
                  <Input
                    size="small"
                    value={settings.announcement.text}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        announcement: {
                          ...settings.announcement,
                          text: e.target.value,
                        },
                      })
                    }
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Link de Destino (rota relativa)</Label>
                  <Input
                    size="small"
                    placeholder="/store"
                    value={settings.announcement.href ?? ""}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        announcement: {
                          ...settings.announcement,
                          href: e.target.value,
                        },
                      })
                    }
                  />
                  {settings.announcement.href &&
                    !isValidRelativeRouteInput(settings.announcement.href) && (
                      <Text size="xsmall" className="text-ui-fg-error">
                        Use uma rota relativa iniciada por &quot;/&quot; (ex:
                        /store).
                      </Text>
                    )}
                </div>
              </>
            )}

            {activeSectionKey === "header" && (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="txt-compact-small-plus">
                      Barra de pesquisa
                    </Label>
                    <Text size="xsmall" className="text-ui-fg-muted">
                      Mostrar campo de pesquisa no topo.
                    </Text>
                  </div>
                  <Switch
                    checked={settings.header.show_search}
                    onCheckedChange={(checked) =>
                      onChange({
                        ...settings,
                        header: { ...settings.header, show_search: checked },
                      })
                    }
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Label>Links de Navegação (3 a 5)</Label>
                    {settings.header.nav_links.length < 5 && (
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() =>
                          onChange({
                            ...settings,
                            header: {
                              ...settings.header,
                              nav_links: [
                                ...settings.header.nav_links,
                                createNextUniqueNavLink(
                                  settings.header.nav_links
                                ),
                              ],
                            },
                          })
                        }
                      >
                        <Plus />
                        Adicionar
                      </Button>
                    )}
                  </div>

                  {settings.header.nav_links.map((link, idx) => {
                    const invalidHref = !isValidRelativeRouteInput(link.href)
                    return (
                      <div key={idx} className="flex flex-col gap-1">
                        <div className="grid grid-cols-12 items-center gap-1.5">
                          <div className="col-span-5">
                            <Input
                              size="small"
                              placeholder="Etiqueta"
                              value={link.label}
                              onChange={(e) => {
                                const next = [...settings.header.nav_links]
                                next[idx] = { ...link, label: e.target.value }
                                onChange({
                                  ...settings,
                                  header: { ...settings.header, nav_links: next },
                                })
                              }}
                            />
                          </div>
                          <div className="col-span-6">
                            <Input
                              size="small"
                              placeholder="/store"
                              value={link.href}
                              onChange={(e) => {
                                const next = [...settings.header.nav_links]
                                next[idx] = { ...link, href: e.target.value }
                                onChange({
                                  ...settings,
                                  header: { ...settings.header, nav_links: next },
                                })
                              }}
                            />
                          </div>
                          <div className="col-span-1 flex justify-end">
                            {settings.header.nav_links.length > 3 && (
                              <button
                                type="button"
                                aria-label={`Remover link ${link.label}`}
                                onClick={() => {
                                  const next = settings.header.nav_links.filter(
                                    (_, i) => i !== idx
                                  )
                                  onChange({
                                    ...settings,
                                    header: {
                                      ...settings.header,
                                      nav_links: next,
                                    },
                                  })
                                }}
                                className="text-ui-fg-muted hover:text-ui-fg-error"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        {invalidHref && (
                          <Text size="xsmall" className="text-ui-fg-error">
                            A rota deve começar por &quot;/&quot;.
                          </Text>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            )}

            {activeSectionKey === "hero" && (
              <>
                <Alert variant="info">
                  Secção principal protegida: o Hero mantém sempre a 1.ª posição
                  estrutural do tema.
                </Alert>

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1.5">
                    <Label>Variante do Hero</Label>
                    <Select
                      size="small"
                      value={settings.hero.layout_variant}
                      onValueChange={(value) =>
                        onChange({
                          ...settings,
                          hero: {
                            ...settings.hero,
                            layout_variant:
                              value as ThemeSettingsShape["hero"]["layout_variant"],
                          },
                        })
                      }
                    >
                      <Select.Trigger>
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="full_bleed">Full Bleed</Select.Item>
                        <Select.Item value="ribbon_card">
                          Ribbon Card
                        </Select.Item>
                        <Select.Item value="split_showcase">
                          Split Showcase
                        </Select.Item>
                      </Select.Content>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>Densidade Vertical</Label>
                    <Select
                      size="small"
                      value={String(heroSection?.settings?.density ?? "spacious")}
                      onValueChange={(value) => {
                        if (!heroSection) return
                        onSectionsChange(
                          updateThemeSectionSettings(sections, heroSection.id, {
                            density: value,
                          })
                        )
                      }}
                    >
                      <Select.Trigger>
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="spacious">Espaçoso</Select.Item>
                        <Select.Item value="compact">Compacto</Select.Item>
                      </Select.Content>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1.5">
                    <Label>Eyebrow</Label>
                    <Input
                      size="small"
                      value={settings.hero.eyebrow}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          hero: { ...settings.hero, eyebrow: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label>Badge do Hero</Label>
                    <Input
                      size="small"
                      placeholder="Ex: Envio 24h"
                      value={settings.hero.badge ?? ""}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          hero: { ...settings.hero, badge: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Título Principal</Label>
                  <Input
                    size="small"
                    value={settings.hero.headline}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        hero: { ...settings.hero, headline: e.target.value },
                      })
                    }
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Subtítulo</Label>
                  <Textarea
                    rows={3}
                    value={settings.hero.subheadline}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        hero: { ...settings.hero, subheadline: e.target.value },
                      })
                    }
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1.5">
                    <Label>Texto do Botão</Label>
                    <Input
                      size="small"
                      value={settings.hero.cta_label}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          hero: { ...settings.hero, cta_label: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label>Rota CTA</Label>
                    <Input
                      size="small"
                      value={settings.hero.cta_href}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          hero: { ...settings.hero, cta_href: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded-[12px] bg-[var(--myshop-surface-subtle)] p-3">
                  <Label>Imagem do Hero</Label>
                  <Input
                    size="small"
                    value={settings.hero.image_url}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        hero: { ...settings.hero, image_url: e.target.value },
                      })
                    }
                  />
                  <label className="bg-[var(--bg-base)] hover:bg-[var(--bg-subtle-hover)] txt-compact-small-plus inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-3 py-1.5 shadow-[var(--buttons-neutral)] transition-colors">
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>
                      {uploadingTarget === "hero"
                        ? "A enviar imagem..."
                        : "Carregar imagem do dispositivo"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadAsset("hero", e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                </div>
              </>
            )}

            {activeSectionKey === "catalog" && (
              <>
                <Alert variant="info">
                  A vitrine de coleções ocupa obrigatoriamente a 2.ª posição da
                  página inicial.
                </Alert>

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1.5">
                    <Label>Coleções Visíveis</Label>
                    <Select
                      size="small"
                      value={String(
                        featuredSection?.settings?.max_collections ?? 3
                      )}
                      onValueChange={(value) => {
                        if (!featuredSection) return
                        onSectionsChange(
                          updateThemeSectionSettings(
                            sections,
                            featuredSection.id,
                            { max_collections: Number(value) }
                          )
                        )
                      }}
                    >
                      <Select.Trigger>
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="2">2 coleções</Select.Item>
                        <Select.Item value="3">3 coleções</Select.Item>
                        <Select.Item value="4">4 coleções</Select.Item>
                        <Select.Item value="6">6 coleções</Select.Item>
                      </Select.Content>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>Colunas Desktop</Label>
                    <Select
                      size="small"
                      value={String(featuredSection?.settings?.columns ?? 3)}
                      onValueChange={(value) => {
                        if (!featuredSection) return
                        onSectionsChange(
                          updateThemeSectionSettings(
                            sections,
                            featuredSection.id,
                            { columns: Number(value) }
                          )
                        )
                      }}
                    >
                      <Select.Trigger>
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="2">2 colunas</Select.Item>
                        <Select.Item value="3">3 colunas</Select.Item>
                        <Select.Item value="4">4 colunas</Select.Item>
                      </Select.Content>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label className="tabular-nums">
                    Raio dos Cantos ({settings.tokens.border_radius_px}px)
                  </Label>
                  <input
                    type="range"
                    min={0}
                    max={16}
                    step={2}
                    value={settings.tokens.border_radius_px}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        tokens: {
                          ...settings.tokens,
                          border_radius_px: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full"
                  />
                </div>
              </>
            )}

            {activeSectionKey === "editorial" && (
              <>
                {storySection && !isSectionStructurallyLocked(storySection.type) && (
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="txt-compact-small-plus">
                        Mostrar secção na página inicial
                      </Label>
                      <Text size="xsmall" className="text-ui-fg-muted">
                        Pode ocultar esta secção sem afetar a publicação.
                      </Text>
                    </div>
                    <Switch
                      checked={storySection.enabled}
                      onCheckedChange={(checked) =>
                        onSectionsChange(
                          toggleThemeSectionEnabled(
                            sections,
                            storySection.id,
                            checked
                          )
                        )
                      }
                    />
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <Label>Alinhamento da Secção</Label>
                  <Select
                    size="small"
                    value={String(storySection?.settings?.alignment ?? "split")}
                    onValueChange={(value) => {
                      if (!storySection) return
                      onSectionsChange(
                        updateThemeSectionSettings(sections, storySection.id, {
                          alignment: value,
                        })
                      )
                    }}
                  >
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="split">Texto + Imagem lado a lado</Select.Item>
                      <Select.Item value="centered">Bloco centrado</Select.Item>
                    </Select.Content>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Título Editorial</Label>
                  <Input
                    size="small"
                    value={settings.editorial.title}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        editorial: {
                          ...settings.editorial,
                          title: e.target.value,
                        },
                      })
                    }
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Texto da História</Label>
                  <Textarea
                    rows={3}
                    value={settings.editorial.body}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        editorial: {
                          ...settings.editorial,
                          body: e.target.value,
                        },
                      })
                    }
                  />
                </div>

                <div className="flex flex-col gap-2 rounded-[12px] bg-[var(--myshop-surface-subtle)] p-3">
                  <Label>Imagem Editorial</Label>
                  <Input
                    size="small"
                    value={settings.editorial.image_url}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        editorial: {
                          ...settings.editorial,
                          image_url: e.target.value,
                        },
                      })
                    }
                  />
                  <label className="bg-[var(--bg-base)] hover:bg-[var(--bg-subtle-hover)] txt-compact-small-plus inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-3 py-1.5 shadow-[var(--buttons-neutral)] transition-colors">
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>
                      {uploadingTarget === "editorial"
                        ? "A enviar imagem..."
                        : "Carregar imagem editorial"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadAsset(
                          "editorial",
                          e.target.files?.[0] ?? null
                        )
                      }
                    />
                  </label>
                </div>
              </>
            )}

            {activeSectionKey === "footer" && (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label>Titular de Copyright</Label>
                  <Input
                    size="small"
                    value={settings.footer.copyright_owner}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        footer: {
                          ...settings.footer,
                          copyright_owner: e.target.value,
                        },
                      })
                    }
                  />
                </div>

                <Alert variant="info">
                  A assinatura discreta &quot;Powered by Mindshop&quot; é
                  preservada automaticamente no rodapé conforme os guardrails da
                  plataforma.
                </Alert>
              </>
            )}
          </div>
        </div>
      )}

      {mode === "brand" && (
        <div className="flex flex-col gap-3.5 p-4">
          <div className="flex flex-col gap-1.5">
            <Label>Nome da Loja na Montra</Label>
            <Input
              size="small"
              value={settings.brand.store_name}
              onChange={(e) =>
                onChange({
                  ...settings,
                  brand: { ...settings.brand, store_name: e.target.value },
                })
              }
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Slogan / Tagline</Label>
            <Input
              size="small"
              value={settings.brand.tagline ?? ""}
              onChange={(e) =>
                onChange({
                  ...settings,
                  brand: { ...settings.brand, tagline: e.target.value },
                })
              }
            />
          </div>

          <div className="flex flex-col gap-2 rounded-[12px] bg-[var(--myshop-surface-subtle)] p-3">
            <Label>Logótipo da Loja</Label>
            <Input
              size="small"
              placeholder="https://... ou /images/..."
              value={settings.brand.logo_url ?? ""}
              onChange={(e) =>
                onChange({
                  ...settings,
                  brand: {
                    ...settings.brand,
                    logo_url: e.target.value || null,
                  },
                })
              }
            />
            <label className="bg-[var(--bg-base)] hover:bg-[var(--bg-subtle-hover)] txt-compact-small-plus inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-3 py-1.5 shadow-[var(--buttons-neutral)] transition-colors">
              <ImageIcon className="h-3.5 w-3.5" />
              <span>
                {uploadingTarget === "logo"
                  ? "A enviar logótipo..."
                  : "Carregar logótipo"}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) =>
                  handleUploadAsset("logo", e.target.files?.[0] ?? null)
                }
              />
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Par Tipográfico Homologado</Label>
            <Select
              size="small"
              value={settings.tokens.font_pair}
              onValueChange={(value) =>
                onChange({
                  ...settings,
                  tokens: {
                    ...settings.tokens,
                    font_pair: value as ThemeSettingsShape["tokens"]["font_pair"],
                  },
                })
              }
            >
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="plus-jakarta-dm">
                  Plus Jakarta Sans + DM Sans
                </Select.Item>
                <Select.Item value="outfit-dm">Outfit + DM Sans</Select.Item>
                <Select.Item value="playfair-source">
                  Playfair Display + Source Serif 4
                </Select.Item>
              </Select.Content>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="tabular-nums">
              Arredondamento Global ({settings.tokens.border_radius_px}px)
            </Label>
            <input
              type="range"
              min={0}
              max={16}
              step={2}
              value={settings.tokens.border_radius_px}
              onChange={(e) =>
                onChange({
                  ...settings,
                  tokens: {
                    ...settings.tokens,
                    border_radius_px: Number(e.target.value),
                  },
                })
              }
              className="w-full"
            />
          </div>
        </div>
      )}

      {mode === "palette" && (
        <div className="divide-y divide-ui-border-base">
          <div className="grid grid-cols-2 gap-2.5 p-4">
            {COLOR_TOKEN_FIELDS.map(([key, label]) => (
              <div key={key} className="flex flex-col gap-1">
                <Label className="txt-compact-xsmall text-ui-fg-subtle">
                  {label}
                </Label>
                <div className="bg-[var(--bg-field)] flex items-center gap-1.5 rounded-[10px] px-2 py-1 shadow-[var(--elevation-card-rest)]">
                  <input
                    type="color"
                    aria-label={label}
                    value={String(settings.tokens[key])}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        tokens: {
                          ...settings.tokens,
                          [key]: e.target.value,
                        },
                      })
                    }
                    className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    aria-label={`${label} hexadecimal`}
                    value={String(settings.tokens[key])}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        tokens: {
                          ...settings.tokens,
                          [key]: e.target.value,
                        },
                      })
                    }
                    className="text-ui-fg-base w-full bg-transparent font-mono text-[11px] focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 p-4">
            <div className="flex items-center justify-between">
              <Heading level="h3">Contraste em Tempo Real</Heading>
              <Button
                size="small"
                variant="secondary"
                isLoading={revalidating}
                onClick={onRevalidate}
              >
                <RefreshCw />
                Validar WCAG
              </Button>
            </div>

            <div className="divide-y divide-[var(--border-base)] rounded-[12px] bg-[var(--myshop-surface-subtle)]">
              <div className="flex items-center justify-between px-3 py-2">
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Texto Principal / Canvas
                </Text>
                <StatusBadge
                  color={bodyContrast && bodyContrast >= 4.5 ? "green" : "red"}
                >
                  <span className="tabular-nums">
                    {bodyContrast ? `${bodyContrast}:1` : "—"}
                  </span>
                </StatusBadge>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Texto CTA / Acento
                </Text>
                <StatusBadge
                  color={ctaContrast && ctaContrast >= 4.5 ? "green" : "red"}
                >
                  <span className="tabular-nums">
                    {ctaContrast ? `${ctaContrast}:1` : "—"}
                  </span>
                </StatusBadge>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Barra de Anúncio
                </Text>
                <StatusBadge
                  color={
                    announcementContrast && announcementContrast >= 4.5
                      ? "green"
                      : "red"
                  }
                >
                  <span className="tabular-nums">
                    {announcementContrast ? `${announcementContrast}:1` : "—"}
                  </span>
                </StatusBadge>
              </div>
            </div>

            {auditReport ? (
              <div className="divide-y divide-[var(--border-base)] rounded-[12px] bg-[var(--myshop-surface-subtle)]">
                <div className="flex items-center justify-between px-3 py-2">
                  <Text size="xsmall" weight="plus">
                    Auditoria do Servidor
                  </Text>
                  <StatusBadge color={auditReport.is_valid ? "green" : "red"}>
                    <span className="tabular-nums">{auditReport.score}%</span>
                  </StatusBadge>
                </div>
                {auditReport.checks.map((chk) => (
                  <div key={chk.code} className="px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="txt-compact-xsmall-plus text-ui-fg-base">
                        {chk.label}
                      </span>
                      <StatusBadge color={chk.passed ? "green" : "red"}>
                        {chk.passed ? "OK" : "Bloqueado"}
                      </StatusBadge>
                    </div>
                    <p className="txt-compact-xsmall text-ui-fg-subtle mt-0.5">
                      {chk.detail}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <Text size="xsmall" className="text-ui-fg-muted">
                Clique em &quot;Validar WCAG&quot; para executar todas as regras
                bloqueantes no servidor.
              </Text>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
