"use client"

import type {
  SectionInstance,
  ThemeSettings,
  ThemeValidationReport,
} from "@lib/theme-engine/contracts"
import type { PreviewSection } from "@modules/theme-studio/components/storefront-preview"
import {
  applyPalettePreset,
  EDITORIAL_IMAGES,
  FONT_OPTIONS,
  HERO_IMAGES,
  HERO_LAYOUT_OPTIONS,
  PALETTE_PRESETS,
} from "@modules/theme-studio/lib/theme-presets"
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutGrid,
  Palette,
  ShieldCheck,
  Sparkles,
  Type,
  X,
  type LucideIcon,
} from "lucide-react"
import { useMemo, useState } from "react"

type AssistantPanelProps = {
  settings: ThemeSettings
  sections: SectionInstance[]
  selectedSection: PreviewSection | null
  report: ThemeValidationReport
  onSettingsChange: (next: ThemeSettings, coalesceKey?: string) => void
  onSectionsChange: (next: SectionInstance[]) => void
  onClose: () => void
}

type Suggestion = {
  id: string
  label: string
  description: string
  icon: LucideIcon
  apply: () => void
}

const SECTION_NAMES: Record<PreviewSection, string> = {
  announcement: "Barra de anúncios",
  header: "Cabeçalho",
  hero: "Hero",
  catalog: "Coleção em destaque",
  editorial: "História da marca",
  footer: "Rodapé",
}

function patchSection(
  sections: SectionInstance[],
  type: SectionInstance["type"],
  patch: { enabled?: boolean; settings?: Record<string, unknown> }
): SectionInstance[] {
  return sections.map((section) => {
    if (section.type !== type) return section
    return {
      ...section,
      enabled: patch.enabled ?? section.enabled,
      settings: { ...section.settings, ...(patch.settings ?? {}) },
    }
  })
}

export default function AssistantPanel({
  settings,
  sections,
  selectedSection,
  report,
  onSettingsChange,
  onSectionsChange,
  onClose,
}: AssistantPanelProps) {
  const [lastNote, setLastNote] = useState<{
    label: string
    result: string
  } | null>(null)

  const suggestions = useMemo<Suggestion[]>(() => {
    const list: Suggestion[] = []
    const brandStory = sections.find((section) => section.type === "brand_story")
    const editorialEnabled = brandStory?.enabled ?? true
    const catalogSection = sections.find(
      (section) => section.type === "featured_collections"
    )
    const columns = Number(catalogSection?.settings.columns ?? 4) === 3 ? 3 : 4

    const paletteIndex = PALETTE_PRESETS.findIndex(
      (preset) =>
        preset.tokens.bg_canvas.toUpperCase() ===
          settings.tokens.bg_canvas.toUpperCase() &&
        preset.tokens.accent_primary.toUpperCase() ===
          settings.tokens.accent_primary.toUpperCase()
    )
    const nextPalette =
      PALETTE_PRESETS[(paletteIndex + 1 + PALETTE_PRESETS.length) % PALETTE_PRESETS.length]
    list.push({
      id: "palette",
      label: `Paleta ${nextPalette.name}`,
      description: "Aplica uma paleta equilibrada com contraste validado.",
      icon: Palette,
      apply: () => {
        onSettingsChange({
          ...settings,
          tokens: applyPalettePreset(settings.tokens, nextPalette),
        })
        setLastNote({
          label: `Paleta ${nextPalette.name}`,
          result: `Paleta ${nextPalette.name} aplicada. Os contrastes foram ajustados automaticamente.`,
        })
      },
    })

    if (selectedSection === "hero" || selectedSection === null) {
      const currentIdx = HERO_LAYOUT_OPTIONS.findIndex(
        (option) => option.id === settings.hero.layout_variant
      )
      const nextLayout =
        HERO_LAYOUT_OPTIONS[(currentIdx + 1) % HERO_LAYOUT_OPTIONS.length]
      list.unshift({
        id: "hero-layout",
        label: `Hero: ${nextLayout.name}`,
        description: nextLayout.description,
        icon: LayoutGrid,
        apply: () => {
          onSettingsChange({
            ...settings,
            hero: { ...settings.hero, layout_variant: nextLayout.id },
          })
          setLastNote({
            label: `Hero: ${nextLayout.name}`,
            result: `A composição do hero passou para ${nextLayout.name}.`,
          })
        },
      })

      const imageIdx = HERO_IMAGES.findIndex(
        (image) => image.src === settings.hero.image_url
      )
      const nextImage = HERO_IMAGES[(imageIdx + 1) % HERO_IMAGES.length]
      list.push({
        id: "hero-image",
        label: `Imagem: ${nextImage.label}`,
        description: "Troca a fotografia principal do hero.",
        icon: ImageIcon,
        apply: () => {
          onSettingsChange({
            ...settings,
            hero: { ...settings.hero, image_url: nextImage.src },
          })
          setLastNote({
            label: `Imagem: ${nextImage.label}`,
            result: `Nova imagem "${nextImage.label}" aplicada ao hero.`,
          })
        },
      })
    }

    if (selectedSection === "editorial") {
      list.unshift({
        id: "editorial-toggle",
        label: editorialEnabled
          ? "Ocultar história da marca"
          : "Mostrar história da marca",
        description: editorialEnabled
          ? "Remove a secção editorial da página inicial."
          : "Adiciona uma secção editorial à página inicial.",
        icon: editorialEnabled ? EyeOff : Eye,
        apply: () => {
          onSectionsChange(
            patchSection(sections, "brand_story", {
              enabled: !editorialEnabled,
            })
          )
          setLastNote({
            label: editorialEnabled
              ? "História da marca ocultada"
              : "História da marca ativada",
            result: editorialEnabled
              ? "A secção editorial foi ocultada da página inicial."
              : "A secção editorial voltou a aparecer na página inicial.",
          })
        },
      })
      const editorialIdx = EDITORIAL_IMAGES.findIndex(
        (image) => image.src === settings.editorial.image_url
      )
      const nextEditorial =
        EDITORIAL_IMAGES[(editorialIdx + 1) % EDITORIAL_IMAGES.length]
      list.push({
        id: "editorial-image",
        label: `Imagem: ${nextEditorial.label}`,
        description: "Atualiza a fotografia editorial.",
        icon: ImageIcon,
        apply: () => {
          onSettingsChange({
            ...settings,
            editorial: {
              ...settings.editorial,
              image_url: nextEditorial.src,
            },
          })
          setLastNote({
            label: `Imagem editorial: ${nextEditorial.label}`,
            result: `A imagem editorial "${nextEditorial.label}" foi aplicada.`,
          })
        },
      })
    }

    if (selectedSection === "catalog") {
      list.unshift({
        id: "catalog-columns",
        label: columns === 4 ? "Usar 3 colunas" : "Usar 4 colunas",
        description: "Ajusta a densidade da grelha de produtos.",
        icon: LayoutGrid,
        apply: () => {
          const next = columns === 4 ? 3 : 4
          onSectionsChange(
            patchSection(sections, "featured_collections", {
              settings: { columns: next },
            })
          )
          setLastNote({
            label: `Grelha com ${next} colunas`,
            result: `A coleção em destaque passou a usar ${next} colunas em ecrã grande.`,
          })
        },
      })
    }

    if (selectedSection === "announcement") {
      list.unshift({
        id: "announcement-toggle",
        label: settings.announcement.enabled
          ? "Ocultar barra de anúncios"
          : "Mostrar barra de anúncios",
        description: "Liga ou desliga a faixa no topo da loja.",
        icon: settings.announcement.enabled ? EyeOff : Eye,
        apply: () => {
          const enabled = !settings.announcement.enabled
          onSettingsChange({
            ...settings,
            announcement: { ...settings.announcement, enabled },
          })
          setLastNote({
            label: enabled
              ? "Barra de anúncios ativada"
              : "Barra de anúncios ocultada",
            result: enabled
              ? "A barra de anúncios voltou a aparecer no topo da loja."
              : "A barra de anúncios foi ocultada.",
          })
        },
      })
    }

    if (selectedSection === "header") {
      list.unshift({
        id: "header-search",
        label: settings.header.show_search
          ? "Ocultar pesquisa"
          : "Mostrar pesquisa",
        description: "Controla o ícone de pesquisa no cabeçalho.",
        icon: settings.header.show_search ? EyeOff : Eye,
        apply: () => {
          const show = !settings.header.show_search
          onSettingsChange({
            ...settings,
            header: { ...settings.header, show_search: show },
          })
          setLastNote({
            label: show ? "Pesquisa visível" : "Pesquisa oculta",
            result: show
              ? "O ícone de pesquisa está visível no cabeçalho."
              : "O ícone de pesquisa foi ocultado do cabeçalho.",
          })
        },
      })
    }

    const fontIdx = FONT_OPTIONS.findIndex(
      (font) => font.id === settings.tokens.font_pair
    )
    const nextFont = FONT_OPTIONS[(fontIdx + 1) % FONT_OPTIONS.length]
    list.push({
      id: "font",
      label: `Tipografia ${nextFont.name}`,
      description: `${nextFont.note}, com ${nextFont.body} no corpo de texto.`,
      icon: Type,
      apply: () => {
        onSettingsChange({
          ...settings,
          tokens: { ...settings.tokens, font_pair: nextFont.id },
        })
        setLastNote({
          label: `Tipografia ${nextFont.name}`,
          result: `O par tipográfico ${nextFont.name} + ${nextFont.body} foi aplicado.`,
        })
      },
    })

    const targetRadius = settings.tokens.border_radius_px < 12 ? 14 : 6
    list.push({
      id: "radius",
      label:
        targetRadius === 14
          ? "Arredondar mais os cantos"
          : "Cantos mais discretos",
      description:
        targetRadius === 14
          ? "Dá um aspeto mais suave a botões e cartões."
          : "Torna botões e cartões mais retos e técnicos.",
      icon: Sparkles,
      apply: () => {
        onSettingsChange({
          ...settings,
          tokens: { ...settings.tokens, border_radius_px: targetRadius },
        })
        setLastNote({
          label: `Cantos com ${targetRadius} px`,
          result: `O arredondamento global passou para ${targetRadius} px.`,
        })
      },
    })

    const seen = new Set<string>()
    return list.filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    }).slice(0, 4)
  }, [onSectionsChange, onSettingsChange, sections, selectedSection, settings])

  const contextLabel = selectedSection
    ? `A editar ${SECTION_NAMES[selectedSection]}`
    : "A analisar a página inicial"

  const passedCount = report.checks.filter((check) => check.passed).length

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--ed-panel)]">
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[var(--ed-line)] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ed-select-soft)] text-[var(--ed-select)]">
            <Sparkles className="h-4 w-4" strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold tracking-[-0.015em] text-[var(--ed-ink)]">
              Assistente MyShop
            </p>
            <p className="truncate text-[11px] text-[var(--ed-muted)]">
              {contextLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar assistente"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--ed-muted)] transition-colors hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)]"
        >
          <X className="h-[17px] w-[17px]" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="rounded-2xl rounded-tl-md border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] px-3.5 py-3 text-[11.5px] leading-[1.65] text-[var(--ed-ink-soft)]">
          Olá! Estou a acompanhar a tua loja em tempo real. Posso ajustar a
          identidade visual ou o conteúdo da secção que tens em foco — sem
          quebrar o contraste nem a estrutura do tema.
        </div>

        <div className="mt-5">
          <p className="mb-2.5 text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[var(--ed-subtle)]">
            Sugestões para ti
          </p>
          <div className="flex flex-col gap-2">
            {suggestions.map((suggestion) => {
              const Icon = suggestion.icon
              return (
                <button
                  key={suggestion.id}
                  type="button"
                  onClick={suggestion.apply}
                  className="group flex items-start gap-2.5 rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel)] p-3 text-left transition-all hover:border-[#cfdcff] hover:bg-[var(--ed-select-soft)]"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--ed-panel-soft)] text-[var(--ed-ink-soft)] transition-colors group-hover:bg-[var(--ed-panel)] group-hover:text-[var(--ed-select)]">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11.5px] font-semibold text-[var(--ed-ink)]">
                      {suggestion.label}
                    </span>
                    <span className="mt-0.5 block text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                      {suggestion.description}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {lastNote && (
          <div className="mt-3 rounded-2xl rounded-tl-md border border-[#cfe6d9] bg-[var(--ed-brand-soft)] px-3.5 py-3">
            <p className="text-[10.5px] font-semibold text-[var(--ed-brand-strong)]">
              {lastNote.label}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-[var(--ed-ink-soft)]">
              {lastNote.result} Podes desfazer com Ctrl+Z.
            </p>
          </div>
        )}

        <div className="mt-5 rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11.5px] font-semibold text-[var(--ed-ink)]">
                Saúde visual
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--ed-muted)]">
                {passedCount} de {report.checks.length} regras cumpridas
              </p>
            </div>
            <span
              className={`inline-flex h-8 min-w-[52px] items-center justify-center rounded-full px-2.5 text-[11.5px] font-semibold tabular-nums ${
                report.is_valid
                  ? "bg-[#E8F6EE] text-[#166534]"
                  : "bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              {report.score}%
            </span>
          </div>

          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#E9E9EC]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                report.is_valid ? "bg-[#22A06B]" : "bg-[#DC2626]"
              }`}
              style={{ width: `${report.score}%` }}
            />
          </div>

          <div className="mt-3 flex flex-col gap-1.5">
            {report.checks.map((check) => (
              <div
                key={check.code}
                className="flex items-start gap-2 text-[10.5px] leading-snug"
              >
                {check.passed ? (
                  <span className="mt-px flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[#E8F6EE] text-[#166534]">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                ) : (
                  <AlertCircle
                    className={`mt-px h-3.5 w-3.5 shrink-0 ${
                      check.severity === "blocking"
                        ? "text-[#DC2626]"
                        : "text-[#D97706]"
                    }`}
                  />
                )}
                <span
                  className={
                    check.passed
                      ? "text-[#52525B]"
                      : check.severity === "blocking"
                        ? "font-medium text-[#B91C1C]"
                        : "font-medium text-[#B45309]"
                  }
                >
                  {check.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-4 flex items-start gap-1.5 text-[10px] leading-relaxed text-[#8A8A94]">
          <ShieldCheck className="mt-px h-3 w-3 shrink-0 text-[#15803D]" />
          Todas as sugestões respeitam o contrato do tema e as regras WCAG AA
          da MyShop.
        </p>
      </div>
    </div>
  )
}
