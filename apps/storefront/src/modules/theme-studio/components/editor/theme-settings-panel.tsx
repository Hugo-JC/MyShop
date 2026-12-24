"use client"

import type { ThemeSettings } from "@lib/theme-engine/contracts"
import { computeContrastRatio } from "@lib/theme-engine/validator"
import {
  Field,
  PanelHeader,
  RangeField,
  SegmentedControl,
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
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"

type ThemeGroupId = "brand" | "palette" | "typography" | "shape"

type ThemeSettingsPanelProps = {
  settings: ThemeSettings
  themeName: string
  onChange: (next: ThemeSettings, coalesceKey?: string) => void
}

const GROUPS: Array<{
  id: ThemeGroupId
  label: string
  heading: string
  subtitle: string
  icon: LucideIcon
}> = [
  {
    id: "brand",
    label: "Marca",
    heading: "Marca e logótipo",
    subtitle: "O nome, a assinatura e o símbolo que identificam a loja.",
    icon: Store,
  },
  {
    id: "palette",
    label: "Cores",
    heading: "Paleta de cores",
    subtitle: "Cores globais com contraste protegido em cada combinação.",
    icon: Palette,
  },
  {
    id: "typography",
    label: "Letras",
    heading: "Tipografia",
    subtitle: "Pares de letras homologados para títulos e corpo de texto.",
    icon: Type,
  },
  {
    id: "shape",
    label: "Forma",
    heading: "Botões, cantos e ritmo",
    subtitle: "Arredondamento, formato dos botões, espaçamento e largura da loja.",
    icon: Sparkles,
  },
]

function GroupLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2.5 text-[11px] font-semibold text-[var(--ed-ink-soft)]">
      {children}
    </p>
  )
}

export default function ThemeSettingsPanel({
  settings,
  themeName,
  onChange,
}: ThemeSettingsPanelProps) {
  const [activeGroup, setActiveGroup] = useState<ThemeGroupId>("palette")
  const [activeColor, setActiveColor] =
    useState<ColorTokenKey>("accent_primary")
  const [hexDraft, setHexDraft] = useState(settings.tokens.accent_primary)
  const [logoError, setLogoError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setHexDraft(settings.tokens[activeColor])
  }, [activeColor, settings.tokens[activeColor]])

  const selectedPreset = detectPalettePreset(settings.tokens)
  const group = GROUPS.find((item) => item.id === activeGroup) ?? GROUPS[1]
  const initials = settings.brand.store_name.slice(0, 2).toUpperCase()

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
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader
        icon={Palette}
        title="Tema da loja"
        subtitle={themeName}
      />

      <div
        className="grid shrink-0 grid-cols-4 gap-1 border-b border-[var(--ed-line)] bg-[var(--ed-panel)] px-3 py-3"
        role="tablist"
        aria-label="Categorias do tema"
      >
        {GROUPS.map((item) => {
          const Icon = item.icon
          const active = activeGroup === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveGroup(item.id)}
              className={`flex flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-[10px] font-semibold transition-all ${
                active
                  ? "bg-[var(--ed-select-soft)] text-[var(--ed-select)]"
                  : "text-[var(--ed-muted)] hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)]"
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.9} />
              {item.label}
            </button>
          )
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mb-4">
          <h3 className="text-[13px] font-semibold tracking-[-0.015em] text-[var(--ed-ink)]">
            {group.heading}
          </h3>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--ed-muted)]">
            {group.subtitle}
          </p>
        </div>

        {activeGroup === "brand" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[var(--ed-line)] bg-[var(--ed-panel)]">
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
                    {initials}
                  </span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[var(--ed-subtle)]">
                  Assinatura da marca
                </p>
                <p className="mt-0.5 truncate text-[13px] font-semibold tracking-[-0.01em] text-[var(--ed-ink)]">
                  {settings.brand.store_name}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] text-[var(--ed-muted)]">
                  {settings.brand.tagline || "Sem frase de marca"}
                </p>
              </div>
            </div>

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
                      brand: { ...settings.brand, store_name: value },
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
                      brand: { ...settings.brand, tagline: value },
                    },
                    "brand.tagline"
                  )
                }
              />
            </Field>

            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-semibold text-[var(--ed-ink-soft)]">
                Logótipo
              </span>
              <div className="rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)]">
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
                        {initials}
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold leading-snug text-[var(--ed-ink)]">
                      {settings.brand.logo_url
                        ? "Logótipo personalizado"
                        : "Sem logótipo"}
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                      PNG, JPG, SVG ou WebP até 2 MB.
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--ed-ink)] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#24322b]"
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
                          brand: { ...settings.brand, logo_url: null },
                        })
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold text-[var(--ed-danger)] transition-colors hover:bg-[#fef2f2]"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remover
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(event) =>
                      handleLogoFile(event.target.files?.[0] ?? null)
                    }
                  />
                </div>
              </div>
              {logoError && (
                <p className="text-[10.5px] font-medium text-[var(--ed-danger)]">
                  {logoError}
                </p>
              )}
            </div>
          </div>
        )}

        {activeGroup === "palette" && (
          <div className="flex flex-col gap-5">
            <div>
              <GroupLabel>Paletas curadas</GroupLabel>
              <div className="grid grid-cols-2 gap-2.5">
                {PALETTE_PRESETS.map((preset) => {
                  const active = selectedPreset === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updateTokens(
                          applyPalettePreset(settings.tokens, preset)
                        )
                      }
                      className={`group rounded-2xl border p-2 text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#2f66f5] focus-visible:ring-offset-2 ${
                        active
                          ? "border-[#2f66f5] bg-[var(--ed-select-soft)] shadow-[0_0_0_3px_rgba(47,102,245,0.12)]"
                          : "border-[var(--ed-line)] bg-[var(--ed-panel)] hover:border-[var(--ed-line-strong)]"
                      }`}
                    >
                      <span
                        className="relative block h-[64px] overflow-hidden rounded-xl border border-black/5"
                        style={{ background: preset.tokens.bg_canvas }}
                      >
                        <span className="absolute inset-x-2 top-2 flex items-center justify-between">
                          <span
                            className="h-1.5 w-8 rounded-full"
                            style={{
                              background: preset.tokens.fg_primary,
                              opacity: 0.85,
                            }}
                          />
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              background: preset.tokens.accent_primary,
                            }}
                          />
                        </span>
                        <span className="absolute inset-x-2 bottom-2 flex items-end gap-1">
                          <span
                            className="h-7 flex-1 rounded-md"
                            style={{
                              background: preset.tokens.accent_soft,
                            }}
                          />
                          <span
                            className="flex h-7 flex-1 items-center justify-center rounded-md"
                            style={{
                              background: preset.tokens.accent_primary,
                            }}
                          >
                            <span
                              className="h-1 w-4 rounded-full"
                              style={{
                                background: preset.tokens.accent_foreground,
                              }}
                            />
                          </span>
                        </span>
                        {active && (
                          <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#2f66f5] text-white shadow-[0_4px_10px_-2px_rgba(47,102,245,0.7)]">
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          </span>
                        )}
                      </span>
                      <span className="mt-2 block">
                        <span className="block truncate text-[11.5px] font-semibold text-[var(--ed-ink)]">
                          {preset.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[9.5px] text-[var(--ed-muted)]">
                          {preset.mood}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <GroupLabel>Cores da loja</GroupLabel>
              <div
                className="grid grid-cols-2 gap-2"
                role="group"
                aria-label="Escolher cor para editar"
              >
                {COLOR_TOKEN_META.map((token) => {
                  const active = activeColor === token.key
                  const value = settings.tokens[token.key]
                  return (
                    <button
                      key={token.key}
                      type="button"
                      aria-label={`Editar ${token.label}`}
                      aria-pressed={active}
                      onClick={() => setActiveColor(token.key)}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#2f66f5] focus-visible:ring-offset-2 ${
                        active
                          ? "border-[#2f66f5] bg-[var(--ed-select-soft)] shadow-[0_0_0_3px_rgba(47,102,245,0.1)]"
                          : "border-[var(--ed-line)] bg-[var(--ed-panel)] hover:border-[var(--ed-line-strong)]"
                      }`}
                    >
                      <span
                        className="h-8 w-8 shrink-0 rounded-[10px] border border-black/10 shadow-inner"
                        style={{ background: value }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] font-semibold text-[var(--ed-ink)]">
                          {token.label}
                        </span>
                        <span className="mt-0.5 block font-mono text-[9.5px] uppercase tracking-[0.02em] text-[var(--ed-muted)]">
                          {value}
                        </span>
                      </span>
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
                  <div className="mt-3 rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold text-[var(--ed-ink)]">
                          {meta.label}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-[var(--ed-muted)]">
                          {meta.hint}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md border border-[var(--ed-line)] bg-[var(--ed-panel)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[var(--ed-muted)]">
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
                          className="h-11 w-full rounded-xl border border-[var(--ed-line-strong)] bg-[var(--ed-panel)] px-3 font-mono text-[12px] font-medium uppercase tracking-[0.03em] text-[var(--ed-ink)] outline-none transition focus:border-[#2f66f5] focus:ring-[3px] focus:ring-[#2f66f5]/15"
                        />
                      </div>
                    </div>
                    <p className="mt-2.5 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                      <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-[var(--ed-brand)]" />
                      Ao alterar uma cor, ajustamos os tons dependentes para
                      preservar o contraste WCAG AA.
                    </p>
                  </div>
                )
              })()}
            </div>

            <div className="rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-[var(--ed-ink)]">
                  Contraste essencial
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--ed-brand)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  WCAG AA
                </span>
              </div>
              <div className="mt-3 flex flex-col gap-2">
                {contrastRows.map((row) => {
                  const passed = row.ratio >= 4.5
                  return (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-2 text-[10.5px]"
                    >
                      <span className="text-[var(--ed-muted)]">
                        {row.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                          passed
                            ? "text-[var(--ed-brand)]"
                            : "text-[var(--ed-danger)]"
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

        {activeGroup === "typography" && (
          <div className="flex flex-col gap-2.5">
            {FONT_OPTIONS.map((font) => {
              const active = settings.tokens.font_pair === font.id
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
                  className={`rounded-2xl border p-3 text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#2f66f5] focus-visible:ring-offset-2 ${
                    active
                      ? "border-[#2f66f5] bg-[var(--ed-select-soft)] shadow-[0_0_0_3px_rgba(47,102,245,0.12)]"
                      : "border-[var(--ed-line)] bg-[var(--ed-panel)] hover:border-[var(--ed-line-strong)]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] text-[22px] font-semibold text-[var(--ed-ink)]"
                      style={{ fontFamily: fontPreviewStack(font.id) }}
                    >
                      Aa
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-[var(--ed-ink)]">
                        {font.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-[var(--ed-muted)]">
                        {font.body} · {font.note}
                      </span>
                    </span>
                    <span
                      className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                        active
                          ? "border-[#2f66f5] bg-[#2f66f5] text-white"
                          : "border-[var(--ed-line-strong)] bg-[var(--ed-panel)]"
                      }`}
                    >
                      {active && (
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      )}
                    </span>
                  </span>
                  <span
                    className="mt-3 block border-t border-[var(--ed-line)] pt-2.5 text-[11.5px] text-[var(--ed-ink-soft)]"
                    style={{ fontFamily: fontPreviewStack(font.id) }}
                  >
                    Essenciais para todos os dias.
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {activeGroup === "shape" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-4 rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-3.5">
              <div>
                <GroupLabel>Espaçamento entre secções</GroupLabel>
                <SegmentedControl
                  ariaLabel="Espaçamento entre secções"
                  value={settings.tokens.section_spacing ?? "comfortable"}
                  options={[
                    { value: "compact", label: "Compacto" },
                    { value: "comfortable", label: "Equilibrado" },
                    { value: "spacious", label: "Amplo" },
                  ]}
                  onChange={(value) =>
                    updateTokens(
                      {
                        ...settings.tokens,
                        section_spacing:
                          value as ThemeSettings["tokens"]["section_spacing"],
                      },
                      "tokens.section_spacing"
                    )
                  }
                />
              </div>
              <div>
                <GroupLabel>Formato dos botões</GroupLabel>
                <SegmentedControl
                  ariaLabel="Formato dos botões"
                  value={settings.tokens.button_shape ?? "pill"}
                  options={[
                    { value: "pill", label: "Pílula" },
                    { value: "rounded", label: "Arredondado" },
                  ]}
                  onChange={(value) =>
                    updateTokens(
                      {
                        ...settings.tokens,
                        button_shape:
                          value as ThemeSettings["tokens"]["button_shape"],
                      },
                      "tokens.button_shape"
                    )
                  }
                />
              </div>
              <div>
                <GroupLabel>Largura do conteúdo</GroupLabel>
                <SegmentedControl
                  ariaLabel="Largura do conteúdo"
                  value={settings.tokens.content_width ?? "wide"}
                  options={[
                    { value: "wide", label: "Ampla" },
                    { value: "normal", label: "Normal" },
                  ]}
                  onChange={(value) =>
                    updateTokens(
                      {
                        ...settings.tokens,
                        content_width:
                          value as ThemeSettings["tokens"]["content_width"],
                      },
                      "tokens.content_width"
                    )
                  }
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-3.5">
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
            </div>

            <div className="rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel)] p-3.5">
              <div className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[var(--ed-subtle)]">
                <ImageIcon className="h-3 w-3" />
                Pré-visualização
              </div>
              <div
                className="mt-3 rounded-[var(--preview-radius)] border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-3.5"
                style={
                  {
                    "--preview-radius": `${settings.tokens.border_radius_px}px`,
                  } as CSSProperties
                }
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center text-[11px] font-semibold"
                      style={{
                        borderRadius: `${settings.tokens.border_radius_px}px`,
                        background: settings.tokens.accent_primary,
                        color: settings.tokens.accent_foreground,
                      }}
                    >
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-semibold text-[var(--ed-ink)]">
                        {settings.brand.store_name}
                      </p>
                      <p className="text-[9.5px] text-[var(--ed-muted)]">
                        Cartão de produto
                      </p>
                    </div>
                  </div>
                  <span
                    className="shrink-0 px-2 py-1 text-[9px] font-semibold"
                    style={{
                      borderRadius: `${settings.tokens.border_radius_px}px`,
                      background: settings.tokens.accent_soft,
                      color: settings.tokens.fg_primary,
                    }}
                  >
                    Novo
                  </span>
                </div>
                <div className="mt-3.5 flex items-center gap-2">
                  <span
                    className="inline-flex h-9 flex-1 items-center justify-center px-3 text-[10.5px] font-semibold"
                    style={{
                      borderRadius: `${settings.tokens.border_radius_px}px`,
                      background: settings.tokens.accent_primary,
                      color: settings.tokens.accent_foreground,
                    }}
                  >
                    Comprar agora
                  </span>
                  <span
                    className="inline-flex h-9 flex-1 items-center justify-center border px-3 text-[10.5px] font-semibold"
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
              <p className="mt-3 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                O arredondamento é aplicado a botões, cartões, selos e imagens
                em toda a loja.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
