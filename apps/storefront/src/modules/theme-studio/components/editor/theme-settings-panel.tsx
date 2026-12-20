"use client"

import type { ThemeSettings } from "@lib/theme-engine/contracts"
import { computeContrastRatio } from "@lib/theme-engine/validator"
import {
  Field,
  PanelHeader,
  RangeField,
  TextArea,
  TextInput,
} from "@modules/theme-studio/components/editor/controls"
import {
  applyPalettePreset,
  COLOR_TOKEN_META,
  detectPalettePreset,
  FONT_OPTIONS,
  fontPreviewStack,
  harmonizeTokenChange,
  normalizeHex,
  PALETTE_PRESETS,
  type ColorTokenKey,
} from "@modules/theme-studio/lib/theme-presets"
import {
  Check,
  ChevronDown,
  Image as ImageIcon,
  Palette,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Type,
  Upload,
  type LucideIcon,
} from "lucide-react"
import React, { useEffect, useRef, useState } from "react"

type ThemeGroupId = "brand" | "palette" | "typography" | "shape"

type ThemeSettingsPanelProps = {
  settings: ThemeSettings
  themeName: string
  onChange: (next: ThemeSettings, coalesceKey?: string) => void
  onClosePanel?: () => void
}

const GROUPS: Array<{
  id: ThemeGroupId
  label: string
  subtitle: string
  icon: LucideIcon
}> = [
  {
    id: "brand",
    label: "Marca e logótipo",
    subtitle: "Nome, assinatura e símbolo",
    icon: Store,
  },
  {
    id: "palette",
    label: "Paleta de cores",
    subtitle: "Cores globais com contraste protegido",
    icon: Palette,
  },
  {
    id: "typography",
    label: "Tipografia",
    subtitle: "Pares de letras homologados",
    icon: Type,
  },
  {
    id: "shape",
    label: "Botões e cantos",
    subtitle: "Arredondamento e linguagem visual",
    icon: Sparkles,
  },
]

export default function ThemeSettingsPanel({
  settings,
  themeName,
  onChange,
  onClosePanel,
}: ThemeSettingsPanelProps) {
  const [openGroup, setOpenGroup] = useState<ThemeGroupId | null>("palette")
  const [activeColor, setActiveColor] =
    useState<ColorTokenKey>("accent_primary")
  const [hexDraft, setHexDraft] = useState(settings.tokens.accent_primary)
  const [logoError, setLogoError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setHexDraft(settings.tokens[activeColor])
  }, [activeColor, settings.tokens[activeColor]])

  const selectedPreset = detectPalettePreset(settings.tokens)

  const updateTokens = (
    tokens: ThemeSettings["tokens"],
    coalesceKey?: string
  ) => {
    onChange({ ...settings, tokens }, coalesceKey)
  }

  const handleHexInput = (raw: string) => {
    setHexDraft(raw)
    const normalized = normalizeHex(raw)
    if (!normalized) return
    updateTokens(
      harmonizeTokenChange(settings.tokens, activeColor, normalized),
      `tokens.${activeColor}`
    )
  }

  const handleLogoFile = (file: File | null) => {
    setLogoError(null)
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setLogoError("Selecione um ficheiro de imagem.")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError("O logótipo deve ter menos de 2 MB.")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange({
          ...settings,
          brand: { ...settings.brand, logo_url: reader.result },
        })
      }
    }
    reader.onerror = () => setLogoError("Não foi possível ler a imagem.")
    reader.readAsDataURL(file)
  }

  const contrastRows = [
    {
      label: "Botão principal",
      ratio: computeContrastRatio(
        settings.tokens.accent_foreground,
        settings.tokens.accent_primary
      ),
    },
    {
      label: "Texto na página",
      ratio: computeContrastRatio(
        settings.tokens.fg_primary,
        settings.tokens.bg_canvas
      ),
    },
    {
      label: "Barra de anúncio",
      ratio: computeContrastRatio(
        settings.tokens.announcement_fg,
        settings.tokens.announcement_bg
      ),
    },
  ]

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <PanelHeader
        title="Configurações do tema"
        subtitle={`${themeName} · identidade global`}
        onClose={() => {
          if (onClosePanel) {
            onClosePanel()
          } else {
            setOpenGroup(null)
          }
        }}
        closeLabel="Fechar configurações do tema"
      />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col divide-y divide-[#EFEFF2]">
          {GROUPS.map((group) => {
            const Icon = group.icon
            const open = openGroup === group.id
            return (
              <div key={group.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenGroup(open ? null : group.id)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAFAFB]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F3F3F5] text-[#52525B]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-[#18181B]">
                      {group.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[10.5px] text-[#8A8A94]">
                      {group.subtitle}
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#8A8A94] transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {open && (
                  <div className="px-4 pb-6">
                    {group.id === "brand" && (
                      <div className="flex flex-col gap-4">
                        <Field
                          label="Nome da marca"
                          count={`${settings.brand.store_name.length}/32`}
                        >
                          <TextInput
                            value={settings.brand.store_name}
                            maxLength={32}
                            placeholder="Nome que aparece na loja"
                            onChange={(value) =>
                              onChange(
                                {
                                  ...settings,
                                  brand: {
                                    ...settings.brand,
                                    store_name: value,
                                  },
                                },
                                "brand.store_name"
                              )
                            }
                          />
                        </Field>

                        <Field
                          label="Frase da marca"
                          hint="Aparece no rodapé e ajuda a apresentar a loja."
                        >
                          <TextArea
                            rows={2}
                            value={settings.brand.tagline ?? ""}
                            maxLength={120}
                            placeholder="Ex: Essenciais modernos com curadoria limpa"
                            onChange={(value) =>
                              onChange(
                                {
                                  ...settings,
                                  brand: {
                                    ...settings.brand,
                                    tagline: value,
                                  },
                                },
                                "brand.tagline"
                              )
                            }
                          />
                        </Field>

                        <div className="flex flex-col gap-2">
                          <span className="text-[11.5px] font-medium text-[#3F3F46]">
                            Logótipo
                          </span>
                          <div className="flex items-center gap-3 rounded-2xl border border-[#E7E7EA] bg-[#FAFAFB] p-3">
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E4E4E8] bg-white">
                              {settings.brand.logo_url ? (
                                <img
                                  src={settings.brand.logo_url}
                                  alt="Logótipo da marca"
                                  className="h-full w-full object-contain p-1.5"
                                />
                              ) : (
                                <span
                                  className="flex h-full w-full items-center justify-center text-[15px] font-semibold"
                                  style={{
                                    background: settings.tokens.accent_primary,
                                    color: settings.tokens.accent_foreground,
                                  }}
                                >
                                  {settings.brand.store_name
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </span>
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[11.5px] font-medium leading-snug text-[#27272A]">
                                {settings.brand.logo_url
                                  ? "Logótipo personalizado"
                                  : "Sem logótipo"}
                              </p>
                              <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#8A8A94]">
                                PNG, JPG, SVG ou WebP até 2 MB.
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#18181B] px-2.5 text-[10.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E]"
                                >
                                  <Upload className="h-3 w-3" />
                                  Escolher imagem
                                </button>
                                {settings.brand.logo_url && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onChange({
                                        ...settings,
                                        brand: {
                                          ...settings.brand,
                                          logo_url: null,
                                        },
                                      })
                                    }
                                    className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[10.5px] font-medium text-[#71717A] transition-colors hover:bg-[#F1F1F3] hover:text-[#18181B]"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Remover
                                  </button>
                                )}
                              </div>
                              <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                className="hidden"
                                onChange={(event) =>
                                  handleLogoFile(
                                    event.target.files?.[0] ?? null
                                  )
                                }
                              />
                            </div>
                          </div>
                          {logoError && (
                            <p className="text-[10.5px] font-medium text-[#B91C1C]">
                              {logoError}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {group.id === "palette" && (
                      <div className="flex flex-col gap-5">
                        <div>
                          <p className="mb-2 text-[11.5px] font-medium text-[#3F3F46]">
                            Paletas prontas
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            {PALETTE_PRESETS.map((preset) => {
                              const active = selectedPreset === preset.id
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    updateTokens(
                                      applyPalettePreset(
                                        settings.tokens,
                                        preset
                                      )
                                    )
                                  }
                                  className={`relative rounded-2xl border p-2.5 text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:ring-offset-2 ${
                                    active
                                      ? "border-[#2F6BFF] bg-[#F7F9FF] shadow-[0_0_0_3px_rgba(47,107,255,0.1)]"
                                      : "border-[#E7E7EA] bg-white hover:border-[#CFCFD6]"
                                  }`}
                                >
                                  <span className="flex items-center gap-1">
                                    {[
                                      preset.tokens.bg_canvas,
                                      preset.tokens.fg_primary,
                                      preset.tokens.accent_primary,
                                      preset.tokens.accent_soft,
                                    ].map((color, idx) => (
                                      <span
                                        key={`${preset.id}-${idx}`}
                                        className="h-4 w-4 rounded-full border border-black/10"
                                        style={{ background: color }}
                                      />
                                    ))}
                                  </span>
                                  <span className="mt-2 block text-[11.5px] font-semibold text-[#18181B]">
                                    {preset.name}
                                  </span>
                                  <span className="mt-0.5 block truncate text-[9.5px] text-[#8A8A94]">
                                    {preset.mood}
                                  </span>
                                  {active && (
                                    <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#2F6BFF] text-white">
                                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                                    </span>
                                  )}
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        <div>
                          <p className="mb-2 text-[11.5px] font-medium text-[#3F3F46]">
                            Cores da loja
                          </p>
                          <div
                            className="grid grid-cols-6 gap-2"
                            role="group"
                            aria-label="Escolher cor para editar"
                          >
                            {COLOR_TOKEN_META.map((token) => {
                              const active = activeColor === token.key
                              return (
                                <button
                                  key={token.key}
                                  type="button"
                                  aria-label={`Editar ${token.label}`}
                                  aria-pressed={active}
                                  title={token.label}
                                  onClick={() => setActiveColor(token.key)}
                                  className={`relative aspect-square w-full rounded-xl border-2 outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:ring-offset-2 ${
                                    active
                                      ? "border-[#2F6BFF] shadow-[0_0_0_3px_rgba(47,107,255,0.14)]"
                                      : "border-[#E4E4E8] hover:border-[#BDBDC7]"
                                  }`}
                                  style={{
                                    background: settings.tokens[token.key],
                                  }}
                                >
                                  {active && (
                                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-[#2F6BFF] text-white">
                                      <Check className="h-2 w-2" strokeWidth={3} />
                                    </span>
                                  )}
                                </button>
                              )
                            })}
                          </div>

                          {(() => {
                            const meta = COLOR_TOKEN_META.find(
                              (token) => token.key === activeColor
                            )!
                            const value = settings.tokens[activeColor]
                            return (
                              <div className="mt-3 rounded-2xl border border-[#E7E7EA] bg-[#FAFAFB] p-3.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-[11.5px] font-semibold text-[#18181B]">
                                      {meta.label}
                                    </p>
                                    <p className="mt-0.5 text-[10px] text-[#8A8A94]">
                                      {meta.hint}
                                    </p>
                                  </div>
                                  <span className="rounded-md border border-[#E4E4E8] bg-white px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-[#8A8A94]">
                                    Global
                                  </span>
                                </div>

                                <div className="mt-3 flex items-center gap-2.5">
                                  <label
                                    className="relative h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-black/10 shadow-inner"
                                    style={{ background: value }}
                                  >
                                    <input
                                      type="color"
                                      value={value}
                                      aria-label={`Selecionar ${meta.label}`}
                                      onChange={(event) =>
                                        updateTokens(
                                          harmonizeTokenChange(
                                            settings.tokens,
                                            activeColor,
                                            event.target.value
                                          ),
                                          `tokens.${activeColor}`
                                        )
                                      }
                                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                    />
                                  </label>
                                  <div className="relative min-w-0 flex-1">
                                    <input
                                      type="text"
                                      value={hexDraft}
                                      aria-label={`Código hexadecimal de ${meta.label}`}
                                      spellCheck={false}
                                      onChange={(event) =>
                                        handleHexInput(event.target.value)
                                      }
                                      onBlur={() =>
                                        setHexDraft(settings.tokens[activeColor])
                                      }
                                      className="h-11 w-full rounded-xl border border-[#E4E4E8] bg-white px-3 font-mono text-[12px] font-medium uppercase tracking-[0.03em] text-[#18181B] outline-none transition focus:border-[#2F6BFF] focus:ring-2 focus:ring-[#2F6BFF]/10"
                                    />
                                  </div>
                                </div>
                                <p className="mt-2.5 flex items-start gap-1.5 text-[10px] leading-relaxed text-[#71717A]">
                                  <ShieldCheck className="mt-px h-3 w-3 shrink-0 text-[#15803D]" />
                                  Ao alterar uma cor, ajustamos os tons
                                  dependentes para preservar o contraste WCAG AA.
                                </p>
                              </div>
                            )
                          })()}
                        </div>

                        <div className="rounded-2xl border border-[#E7E7EA] bg-white p-3.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11.5px] font-semibold text-[#18181B]">
                              Contraste essencial
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#15803D]">
                              <ShieldCheck className="h-3 w-3" />
                              WCAG AA
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-col gap-2">
                            {contrastRows.map((row) => {
                              const passed = row.ratio >= 4.5
                              return (
                                <div
                                  key={row.label}
                                  className="flex items-center justify-between gap-2 text-[10.5px]"
                                >
                                  <span className="text-[#52525B]">
                                    {row.label}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                                      passed
                                        ? "text-[#15803D]"
                                        : "text-[#B91C1C]"
                                    }`}
                                  >
                                    {row.ratio.toFixed(2)}:1
                                    {passed && (
                                      <Check className="h-3 w-3" strokeWidth={3} />
                                    )}
                                  </span>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {group.id === "typography" && (
                      <div className="flex flex-col gap-2">
                        {FONT_OPTIONS.map((font) => {
                          const active =
                            settings.tokens.font_pair === font.id
                          return (
                            <button
                              key={font.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                updateTokens({
                                  ...settings.tokens,
                                  font_pair: font.id,
                                })
                              }
                              className={`flex items-center gap-3 rounded-2xl border p-3 text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:ring-offset-2 ${
                                active
                                  ? "border-[#2F6BFF] bg-[#F7F9FF] shadow-[0_0_0_3px_rgba(47,107,255,0.1)]"
                                  : "border-[#E7E7EA] bg-white hover:border-[#CFCFD6]"
                              }`}
                            >
                              <span
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#ECECEF] bg-white text-[19px] font-semibold text-[#18181B]"
                                style={{ fontFamily: fontPreviewStack(font.id) }}
                              >
                                Aa
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[12px] font-semibold text-[#18181B]">
                                  {font.name}
                                </span>
                                <span className="mt-0.5 block truncate text-[10px] text-[#8A8A94]">
                                  {font.body} · {font.note}
                                </span>
                              </span>
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  active
                                    ? "border-[#2F6BFF] bg-[#2F6BFF] text-white"
                                    : "border-[#D4D4D8]"
                                }`}
                              >
                                {active && (
                                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                                )}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}

                    {group.id === "shape" && (
                      <div className="flex flex-col gap-5">
                        <RangeField
                          label="Arredondamento dos cantos"
                          value={settings.tokens.border_radius_px}
                          min={0}
                          max={16}
                          step={1}
                          unit="px"
                          onChange={(value) =>
                            updateTokens(
                              { ...settings.tokens, border_radius_px: value },
                              "tokens.border_radius_px"
                            )
                          }
                        />

                        <div className="rounded-2xl border border-[#E7E7EA] bg-[#FAFAFB] p-3.5">
                          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-[#8A8A94]">
                            <ImageIcon className="h-3 w-3" />
                            Pré-visualização
                          </div>
                          <div
                            className="mt-3 flex flex-col gap-3 rounded-[var(--preview-radius)] border border-[#E4E4E8] bg-white p-3.5"
                            style={
                              {
                                "--preview-radius": `${settings.tokens.border_radius_px}px`,
                              } as React.CSSProperties
                            }
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className="flex h-9 w-9 items-center justify-center text-[11px] font-semibold"
                                  style={{
                                    borderRadius: `${settings.tokens.border_radius_px}px`,
                                    background: settings.tokens.accent_primary,
                                    color: settings.tokens.accent_foreground,
                                  }}
                                >
                                  {settings.brand.store_name
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </span>
                                <div>
                                  <p className="text-[11.5px] font-semibold text-[#18181B]">
                                    {settings.brand.store_name}
                                  </p>
                                  <p className="text-[9.5px] text-[#8A8A94]">
                                    Cartão de produto
                                  </p>
                                </div>
                              </div>
                              <span
                                className="px-2 py-1 text-[9px] font-semibold"
                                style={{
                                  borderRadius: `${settings.tokens.border_radius_px}px`,
                                  background: settings.tokens.accent_soft,
                                  color: settings.tokens.fg_primary,
                                }}
                              >
                                Novo
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-flex h-8 flex-1 items-center justify-center px-3 text-[10.5px] font-semibold"
                                style={{
                                  borderRadius: `${settings.tokens.border_radius_px}px`,
                                  background: settings.tokens.accent_primary,
                                  color: settings.tokens.accent_foreground,
                                }}
                              >
                                Comprar agora
                              </span>
                              <span
                                className="inline-flex h-8 flex-1 items-center justify-center border px-3 text-[10.5px] font-semibold"
                                style={{
                                  borderRadius: `${settings.tokens.border_radius_px}px`,
                                  borderColor: settings.tokens.border_subtle,
                                  color: settings.tokens.fg_primary,
                                }}
                              >
                                Ver coleção
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
