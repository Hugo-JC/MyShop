import {
  Adjustments,
  ArrowPath,
  CheckCircleSolid,
  LayoutLeftRight,
  Photo,
  Plus,
  Swatch,
  Trash,
} from "@medusajs/icons"
import {
  Button,
  Input,
  Label,
  Select,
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
import type { CustomizerFocusSection } from "./theme-preview-canvas"

export type SidebarMode = "sections" | "theme-settings" | "brand-b2"

type ThemeCustomizerSidebarProps = {
  mode: SidebarMode
  onModeChange: (mode: SidebarMode) => void
  focusSection: CustomizerFocusSection
  onFocusSectionChange: (section: CustomizerFocusSection) => void
  settings: ThemeSettingsShape
  onChange: (next: ThemeSettingsShape) => void
  storeSlug?: string
  auditReport: ValidationReport | null
  onRevalidate: () => void
  revalidating?: boolean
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
}> = [
  {
    id: "announcement",
    label: "Barra de Anúncio",
    subtitle: "Texto promocional e badge superior",
  },
  {
    id: "header",
    label: "Cabeçalho 3 Zonas",
    subtitle: "Menu principal e caixa de pesquisa",
  },
  {
    id: "hero",
    label: "Hero & Badges",
    subtitle: "Layout, eyebrow, badge e chamada à ação",
  },
  {
    id: "catalog",
    label: "Catálogo & Cartões",
    subtitle: "Raio, contrastes e cartões em AOA",
  },
  {
    id: "editorial",
    label: "História & Rodapé",
    subtitle: "Texto editorial e direitos de autor",
  },
]

export const ThemeCustomizerSidebar = ({
  mode,
  onModeChange,
  focusSection,
  onFocusSectionChange,
  settings,
  onChange,
  storeSlug,
  auditReport,
  onRevalidate,
  revalidating,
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
          ? "Imagem enviada para Backblaze B2."
          : "Imagem guardada e aplicada ao rascunho."
      )
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Falha ao carregar imagem para Backblaze B2."
      )
    } finally {
      setUploadingTarget(null)
    }
  }

  const activeSectionKey =
    focusSection === "all" ? "hero" : focusSection

  return (
    <div className="flex h-full overflow-hidden rounded-3xl bg-white shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
      {/* Shopify OS 2.0 Left Icon Rail */}
      <div className="flex w-12 shrink-0 flex-col items-center gap-2 border-r border-[#EAEAE6] bg-[#F6F6F4] py-3">
        <button
          type="button"
          title="Secções & Elementos"
          onClick={() => onModeChange("sections")}
          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
            mode === "sections"
              ? "bg-[#1F2937] text-white"
              : "text-[#5A606D] hover:bg-white hover:text-[#1A1C20]"
          }`}
        >
          <LayoutLeftRight className="h-4 w-4" />
        </button>

        <button
          type="button"
          title="Estilo Global & WCAG AA"
          onClick={() => onModeChange("theme-settings")}
          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
            mode === "theme-settings"
              ? "bg-[#1F2937] text-white"
              : "text-[#5A606D] hover:bg-white hover:text-[#1A1C20]"
          }`}
        >
          <Swatch className="h-4 w-4" />
        </button>

        <button
          type="button"
          title="Marca & Backblaze B2"
          onClick={() => onModeChange("brand-b2")}
          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
            mode === "brand-b2"
              ? "bg-[#1F2937] text-white"
              : "text-[#5A606D] hover:bg-white hover:text-[#1A1C20]"
          }`}
        >
          <Photo className="h-4 w-4" />
        </button>
      </div>

      {/* Collapsible Sidebar Panel */}
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <Text size="xsmall" className="font-medium text-[#6B7280]">
              {mode === "sections"
                ? "Estrutura estilo Shopify"
                : mode === "theme-settings"
                  ? "Tokens & Auditoria"
                  : "Media externa Backblaze B2"}
            </Text>
            <Text size="small" weight="plus" className="text-[#1A1C20]">
              {mode === "sections"
                ? "Secções & Elementos"
                : mode === "theme-settings"
                  ? "Estilo Global"
                  : "Marca & Ficheiros B2"}
            </Text>
          </div>
          {mode === "sections" && (
            <button
              type="button"
              onClick={() =>
                onFocusSectionChange(focusSection === "all" ? "hero" : "all")
              }
              className="rounded-lg bg-[#F6F6F4] px-2.5 py-1 text-[11px] font-medium text-[#1A1C20] hover:bg-[#EAEAE6]"
            >
              {focusSection === "all" ? "Focar Secção" : "Ver Todas"}
            </button>
          )}
        </div>

        {/* Mode 1: Sections & Elements */}
        {mode === "sections" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5 rounded-2xl bg-[#F6F6F4] p-2">
              {SECTION_ITEMS.map((item) => {
                const isSelected = activeSectionKey === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onFocusSectionChange(item.id)}
                    className={`flex flex-col rounded-xl px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? "bg-white text-[#1A1C20] shadow-xs"
                        : "text-[#5A606D] hover:bg-white/60 hover:text-[#1A1C20]"
                    }`}
                  >
                    <span className="text-xs font-medium">{item.label}</span>
                    <span className="text-[11px] text-[#6B7280]">
                      {item.subtitle}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Inspector for selected section */}
            {activeSectionKey === "announcement" && (
              <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium text-[#1A1C20]">
                    Exibir barra superior
                  </Label>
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
                  <Label className="text-xs text-[#5A606D]">
                    Badge do Anúncio
                  </Label>
                  <Input
                    size="small"
                    placeholder="Ex: Novo ou Envio Angola"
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
                  <Label className="text-xs text-[#5A606D]">
                    Texto do Anúncio
                  </Label>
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
              </div>
            )}

            {activeSectionKey === "header" && (
              <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium text-[#1A1C20]">
                    Mostrar pesquisa no cabeçalho
                  </Label>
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
                    <Label className="text-xs text-[#5A606D]">
                      Links do Menu (3 a 5)
                    </Label>
                    {settings.header.nav_links.length < 5 && (
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...settings,
                            header: {
                              ...settings.header,
                              nav_links: [
                                ...settings.header.nav_links,
                                { label: "Coleção", href: "/mystore" },
                              ],
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                      >
                        <Plus className="h-3 w-3" />
                        Adicionar
                      </button>
                    )}
                  </div>

                  {settings.header.nav_links.map((link, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 items-center gap-1.5"
                    >
                      <div className="col-span-5">
                        <Input
                          size="small"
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
                            onClick={() => {
                              const next = settings.header.nav_links.filter(
                                (_, i) => i !== idx
                              )
                              onChange({
                                ...settings,
                                header: { ...settings.header, nav_links: next },
                              })
                            }}
                            className="text-[#6B7280] hover:text-red-600"
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSectionKey === "hero" && (
              <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-[#5A606D]">Layout do Hero</Label>
                  <Select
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
                      <Select.Item value="ribbon_card">Ribbon Card</Select.Item>
                      <Select.Item value="split_showcase">
                        Split Showcase
                      </Select.Item>
                    </Select.Content>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-[#5A606D]">Eyebrow</Label>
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
                    <Label className="text-xs text-[#5A606D]">
                      Badge do Hero
                    </Label>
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
                  <Label className="text-xs text-[#5A606D]">
                    Título Principal
                  </Label>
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
                  <Label className="text-xs text-[#5A606D]">Subtítulo</Label>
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
                    <Label className="text-xs text-[#5A606D]">Texto CTA</Label>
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
                    <Label className="text-xs text-[#5A606D]">Rota CTA</Label>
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
              </div>
            )}

            {activeSectionKey === "catalog" && (
              <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                <Text size="xsmall" className="text-[#5A606D]">
                  Os cartões do catálogo herdam o raio de cantos e cor de acento
                  para destacar produtos sem ruído visual.
                </Text>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-[#5A606D]">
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
                    className="w-full accent-[#1F2937]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-[#5A606D]">
                      Cor do Botão
                    </Label>
                    <Input
                      size="small"
                      value={settings.tokens.accent_primary}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          tokens: {
                            ...settings.tokens,
                            accent_primary: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-[#5A606D]">
                      Superfície Card
                    </Label>
                    <Input
                      size="small"
                      value={settings.tokens.bg_surface}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          tokens: {
                            ...settings.tokens,
                            bg_surface: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {activeSectionKey === "editorial" && (
              <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-[#5A606D]">
                    Título Editorial
                  </Label>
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
                  <Label className="text-xs text-[#5A606D]">
                    Texto da História
                  </Label>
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
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-[#5A606D]">
                    Titular Copyright (Rodapé)
                  </Label>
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
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Global Theme Settings & WCAG AA Audit */}
        {mode === "theme-settings" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ["bg_canvas", "Canvas"],
                    ["bg_surface", "Superfície"],
                    ["fg_primary", "Texto Base"],
                    ["accent_primary", "Acento CTA"],
                    ["accent_foreground", "Texto CTA"],
                    ["announcement_bg", "Fundo Anúncio"],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex flex-col gap-1">
                    <Label className="text-[11px] text-[#5A606D]">
                      {label}
                    </Label>
                    <div className="flex items-center gap-1.5 rounded-xl bg-white px-2 py-1">
                      <input
                        type="color"
                        value={settings.tokens[key]}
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
                        value={settings.tokens[key]}
                        onChange={(e) =>
                          onChange({
                            ...settings,
                            tokens: {
                              ...settings.tokens,
                              [key]: e.target.value,
                            },
                          })
                        }
                        className="w-full bg-transparent font-mono text-[11px] text-[#1A1C20] focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-[#5A606D]">
                  Par Tipográfico Homologado
                </Label>
                <Select
                  value={settings.tokens.font_pair}
                  onValueChange={(value) =>
                    onChange({
                      ...settings,
                      tokens: {
                        ...settings.tokens,
                        font_pair:
                          value as ThemeSettingsShape["tokens"]["font_pair"],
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
                    <Select.Item value="outfit-dm">
                      Outfit + DM Sans
                    </Select.Item>
                    <Select.Item value="playfair-source">
                      Playfair Display + Source Serif 4
                    </Select.Item>
                  </Select.Content>
                </Select>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 rounded-2xl bg-[#F6F6F4] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Adjustments className="h-3.5 w-3.5 text-[#1A1C20]" />
                  <Text size="xsmall" weight="plus" className="text-[#1A1C20]">
                    Auditoria WCAG AA &amp; Guardrails
                  </Text>
                </div>
                <Button
                  size="small"
                  variant="secondary"
                  isLoading={revalidating}
                  onClick={onRevalidate}
                  className="rounded-lg"
                >
                  <ArrowPath className="h-3.5 w-3.5" />
                  Validar
                </Button>
              </div>

              {auditReport ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2">
                    <span className="text-xs font-medium text-[#1A1C20]">
                      Pontuação
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                        auditReport.is_valid
                          ? "text-[#059669]"
                          : "text-[#DC2626]"
                      }`}
                    >
                      {auditReport.is_valid && (
                        <CheckCircleSolid className="h-3.5 w-3.5" />
                      )}
                      {auditReport.score}%
                    </span>
                  </div>
                  {auditReport.checks.map((chk) => (
                    <div
                      key={chk.code}
                      className="rounded-xl bg-white px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#1A1C20]">
                          {chk.label}
                        </span>
                        <span
                          className={`text-[10px] font-semibold ${
                            chk.passed ? "text-[#059669]" : "text-[#DC2626]"
                          }`}
                        >
                          {chk.passed ? "OK" : "BLOQUEADO"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#5A606D]">
                        {chk.detail}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <Text size="xsmall" className="text-[#5A606D]">
                  Clique em Validar para auditar contraste e estrutura.
                </Text>
              )}
            </div>
          </div>
        )}

        {/* Mode 3: Brand Identity & Backblaze B2 Upload */}
        {mode === "brand-b2" && (
          <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-[#5A606D]">
                Nome da Loja na Montra
              </Label>
              <Input
                size="small"
                value={settings.brand.store_name}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    brand: {
                      ...settings.brand,
                      store_name: e.target.value,
                    },
                  })
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-[#5A606D]">Tagline</Label>
              <Input
                size="small"
                value={settings.brand.tagline ?? ""}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    brand: {
                      ...settings.brand,
                      tagline: e.target.value,
                    },
                  })
                }
              />
            </div>

            <div className="flex flex-col gap-2 rounded-xl bg-white p-3">
              <Label className="text-xs font-medium text-[#1A1C20]">
                Logótipo (Backblaze B2)
              </Label>
              <Input
                size="small"
                placeholder="https://...backblazeb2.com/..."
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
              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F6F6F4] px-3 py-2 text-xs font-medium text-[#1A1C20] hover:bg-[#EAEAE6]">
                <Photo className="h-3.5 w-3.5" />
                <span>
                  {uploadingTarget === "logo"
                    ? "A enviar para B2..."
                    : "Carregar Logo para B2"}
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

            <div className="flex flex-col gap-2 rounded-xl bg-white p-3">
              <Label className="text-xs font-medium text-[#1A1C20]">
                Imagem do Hero (Backblaze B2)
              </Label>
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
              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F6F6F4] px-3 py-2 text-xs font-medium text-[#1A1C20] hover:bg-[#EAEAE6]">
                <Photo className="h-3.5 w-3.5" />
                <span>
                  {uploadingTarget === "hero"
                    ? "A enviar para B2..."
                    : "Enviar Imagem Hero para B2"}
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

            <div className="flex flex-col gap-2 rounded-xl bg-white p-3">
              <Label className="text-xs font-medium text-[#1A1C20]">
                Imagem Editorial (Backblaze B2)
              </Label>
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
              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F6F6F4] px-3 py-2 text-xs font-medium text-[#1A1C20] hover:bg-[#EAEAE6]">
                <Photo className="h-3.5 w-3.5" />
                <span>
                  {uploadingTarget === "editorial"
                    ? "A enviar para B2..."
                    : "Enviar Editorial para B2"}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleUploadAsset("editorial", e.target.files?.[0] ?? null)
                  }
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
