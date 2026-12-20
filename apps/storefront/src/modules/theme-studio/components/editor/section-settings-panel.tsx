"use client"

import type {
  SectionInstance,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import { createNextUniqueNavLink } from "@lib/util/nav-links"
import {
  Field,
  ImagePicker,
  PanelHeader,
  RangeField,
  SegmentedControl,
  SwitchRow,
  TextArea,
  TextInput,
} from "@modules/theme-studio/components/editor/controls"
import type { PreviewSection } from "@modules/theme-studio/components/storefront-preview"
import {
  EDITORIAL_IMAGES,
  HERO_IMAGES,
  HERO_LAYOUT_OPTIONS,
} from "@modules/theme-studio/lib/theme-presets"
import {
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Megaphone,
  PanelBottom,
  PanelTop,
  Plus,
  Sparkles,
  Trash2,
  type LucideIcon,
} from "lucide-react"
type SectionSettingsPanelProps = {
  selected: PreviewSection
  settings: ThemeSettings
  sections: SectionInstance[]
  onChange: (next: ThemeSettings, coalesceKey?: string) => void
  onSectionsChange: (
    next: SectionInstance[],
    coalesceKey?: string
  ) => void
  onClose: () => void
}

const SECTION_META: Record<
  PreviewSection,
  { label: string; subtitle: string; icon: LucideIcon }
> = {
  announcement: {
    label: "Barra de anúncios",
    subtitle: "Mensagem no topo da loja",
    icon: Megaphone,
  },
  header: {
    label: "Cabeçalho",
    subtitle: "Marca, menu e pesquisa",
    icon: PanelTop,
  },
  hero: {
    label: "Hero",
    subtitle: "Primeira impressão da loja",
    icon: ImageIcon,
  },
  catalog: {
    label: "Coleção em destaque",
    subtitle: "Grelha de produtos",
    icon: LayoutGrid,
  },
  editorial: {
    label: "História da marca",
    subtitle: "Conteúdo editorial",
    icon: Sparkles,
  },
  footer: {
    label: "Rodapé",
    subtitle: "Assinatura e direitos",
    icon: PanelBottom,
  },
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

export default function SectionSettingsPanel({
  selected,
  settings,
  sections,
  onChange,
  onSectionsChange,
  onClose,
}: SectionSettingsPanelProps) {
  const meta = SECTION_META[selected]
  const Icon = meta.icon

  const brandStory = sections.find((section) => section.type === "brand_story")
  const catalogSection = sections.find(
    (section) => section.type === "featured_collections"
  )
  const brandStoryEnabled = brandStory?.enabled ?? false
  const columns = Number(catalogSection?.settings.columns ?? 4) === 3 ? "3" : "4"
  const maxProducts = Math.min(
    4,
    Math.max(3, Number(catalogSection?.settings.max_collections ?? 4))
  )

  const isToggleable = selected === "announcement" || selected === "editorial"
  const isCurrentlyVisible =
    selected === "announcement"
      ? settings.announcement.enabled
      : selected === "editorial"
        ? brandStoryEnabled
        : true

  const toggleVisibility = () => {
    if (selected === "announcement") {
      onChange(
        {
          ...settings,
          announcement: {
            ...settings.announcement,
            enabled: !settings.announcement.enabled,
          },
        },
        "announcement.enabled"
      )
      return
    }
    if (selected === "editorial") {
      onSectionsChange(
        patchSection(sections, "brand_story", {
          enabled: !brandStoryEnabled,
        })
      )
    }
  }

  const updateNavLink = (
    index: number,
    patch: Partial<{ label: string; href: string }>,
    coalesceKey: string
  ) => {
    const next = settings.header.nav_links.map((link, idx) =>
      idx === index ? { ...link, ...patch } : link
    )
    onChange(
      { ...settings, header: { ...settings.header, nav_links: next } },
      coalesceKey
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <PanelHeader
        icon={Icon}
        title={meta.label}
        subtitle={meta.subtitle}
        onClose={onClose}
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        {selected === "announcement" && (
          <div className="flex flex-col gap-4">
            <SwitchRow
              label="Mostrar barra de anúncios"
              description="Uma faixa fina no topo para novidades, envios ou campanhas."
              checked={settings.announcement.enabled}
              onChange={(checked) =>
                onChange(
                  {
                    ...settings,
                    announcement: {
                      ...settings.announcement,
                      enabled: checked,
                    },
                  },
                  "announcement.enabled"
                )
              }
            />

            <Field
              label="Selo"
              count={`${(settings.announcement.badge ?? "").length}/24`}
              hint="Opcional. Aparece antes da mensagem."
            >
              <TextInput
                value={settings.announcement.badge ?? ""}
                maxLength={24}
                placeholder="Ex: Envio Expresso"
                onChange={(value) =>
                  onChange(
                    {
                      ...settings,
                      announcement: {
                        ...settings.announcement,
                        badge: value,
                      },
                    },
                    "announcement.badge"
                  )
                }
              />
            </Field>

            <Field
              label="Mensagem"
              count={`${settings.announcement.text.length}/80`}
            >
              <TextInput
                value={settings.announcement.text}
                maxLength={80}
                placeholder="Ex: Envio grátis em compras acima de 30.000 Kz"
                onChange={(value) =>
                  onChange(
                    {
                      ...settings,
                      announcement: {
                        ...settings.announcement,
                        text: value,
                      },
                    },
                    "announcement.text"
                  )
                }
              />
            </Field>

            <Field
              label="Link"
              hint="Use um caminho interno, como /collections/novidades."
            >
              <TextInput
                value={settings.announcement.href ?? ""}
                placeholder="/mystore"
                onChange={(value) =>
                  onChange(
                    {
                      ...settings,
                      announcement: {
                        ...settings.announcement,
                        href: value,
                      },
                    },
                    "announcement.href"
                  )
                }
              />
            </Field>
          </div>
        )}

        {selected === "header" && (
          <div className="flex flex-col gap-4">
            <SwitchRow
              label="Mostrar pesquisa"
              description="Ícone de pesquisa no cabeçalho em ecrãs grandes."
              checked={settings.header.show_search}
              onChange={(checked) =>
                onChange(
                  {
                    ...settings,
                    header: { ...settings.header, show_search: checked },
                  },
                  "header.show_search"
                )
              }
            />

            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11.5px] font-medium text-[#3F3F46]">
                    Menu principal
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-[#8A8A94]">
                    Entre 3 e 5 links.
                  </p>
                </div>
                <span className="rounded-md bg-[#F3F3F5] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#71717A]">
                  {settings.header.nav_links.length}/5
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {settings.header.nav_links.map((link, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E7E7EA] bg-[#FAFAFB] p-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={link.label}
                        maxLength={20}
                        aria-label={`Nome do link ${idx + 1}`}
                        placeholder="Nome"
                        onChange={(event) =>
                          updateNavLink(
                            idx,
                            { label: event.target.value },
                            `header.nav.${idx}.label`
                          )
                        }
                        className="h-8 min-w-0 flex-1 rounded-lg border border-[#E4E4E8] bg-white px-2.5 text-[11.5px] font-medium text-[#18181B] outline-none focus:border-[#2F6BFF] focus:ring-2 focus:ring-[#2F6BFF]/10"
                      />
                      <button
                        type="button"
                        aria-label={`Remover link ${link.label}`}
                        disabled={settings.header.nav_links.length <= 3}
                        onClick={() => {
                          const next = settings.header.nav_links.filter(
                            (_, index) => index !== idx
                          )
                          onChange({
                            ...settings,
                            header: { ...settings.header, nav_links: next },
                          })
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8A8A94] transition-colors hover:bg-[#F1F1F3] hover:text-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="url"
                      value={link.href}
                      aria-label={`Endereço do link ${idx + 1}`}
                      placeholder="/collections/novidades"
                      onChange={(event) =>
                        updateNavLink(
                          idx,
                          { href: event.target.value },
                          `header.nav.${idx}.href`
                        )
                      }
                      className="mt-1.5 h-8 w-full rounded-lg border border-[#E4E4E8] bg-white px-2.5 font-mono text-[10.5px] text-[#52525B] outline-none focus:border-[#2F6BFF] focus:ring-2 focus:ring-[#2F6BFF]/10"
                    />
                  </div>
                ))}
              </div>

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
                          createNextUniqueNavLink(settings.header.nav_links),
                        ],
                      },
                    })
                  }
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#D4D4D8] text-[11.5px] font-semibold text-[#3F3F46] transition-colors hover:border-[#A1A1AA] hover:bg-[#FAFAFB]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar link
                </button>
              )}
            </div>
          </div>
        )}

        {selected === "hero" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-[11.5px] font-medium text-[#3F3F46]">
                Composição
              </span>
              <SegmentedControl
                ariaLabel="Composição do hero"
                value={settings.hero.layout_variant}
                options={HERO_LAYOUT_OPTIONS.map((option) => ({
                  value: option.id,
                  label: option.name.split(" ")[0],
                }))}
                onChange={(value) =>
                  onChange(
                    {
                      ...settings,
                      hero: { ...settings.hero, layout_variant: value },
                    },
                    "hero.layout_variant"
                  )
                }
              />
              <p className="text-[10.5px] leading-relaxed text-[#8A8A94]">
                {
                  HERO_LAYOUT_OPTIONS.find(
                    (option) => option.id === settings.hero.layout_variant
                  )?.description
                }
              </p>
            </div>

            <ImagePicker
              label="Imagem de fundo"
              options={HERO_IMAGES}
              value={settings.hero.image_url}
              onChange={(src) =>
                onChange(
                  {
                    ...settings,
                    hero: { ...settings.hero, image_url: src },
                  },
                  "hero.image_url"
                )
              }
            />

            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Sobretítulo" count={`${settings.hero.eyebrow.length}/40`}>
                <TextInput
                  value={settings.hero.eyebrow}
                  maxLength={40}
                  onChange={(value) =>
                    onChange(
                      {
                        ...settings,
                        hero: { ...settings.hero, eyebrow: value },
                      },
                      "hero.eyebrow"
                    )
                  }
                />
              </Field>
              <Field label="Selo" count={`${(settings.hero.badge ?? "").length}/32`}>
                <TextInput
                  value={settings.hero.badge ?? ""}
                  maxLength={32}
                  placeholder="Opcional"
                  onChange={(value) =>
                    onChange(
                      {
                        ...settings,
                        hero: { ...settings.hero, badge: value },
                      },
                      "hero.badge"
                    )
                  }
                />
              </Field>
            </div>

            <Field
              label="Título principal"
              count={`${settings.hero.headline.length}/72`}
            >
              <TextArea
                rows={3}
                value={settings.hero.headline}
                maxLength={72}
                onChange={(value) =>
                  onChange(
                    {
                      ...settings,
                      hero: { ...settings.hero, headline: value },
                    },
                    "hero.headline"
                  )
                }
              />
            </Field>

            <Field
              label="Descrição"
              count={`${settings.hero.subheadline.length}/140`}
            >
              <TextArea
                rows={3}
                value={settings.hero.subheadline}
                maxLength={140}
                onChange={(value) =>
                  onChange(
                    {
                      ...settings,
                      hero: { ...settings.hero, subheadline: value },
                    },
                    "hero.subheadline"
                  )
                }
              />
            </Field>

            <div className="grid grid-cols-2 gap-2.5">
              <Field
                label="Botão"
                count={`${settings.hero.cta_label.length}/24`}
              >
                <TextInput
                  value={settings.hero.cta_label}
                  maxLength={24}
                  onChange={(value) =>
                    onChange(
                      {
                        ...settings,
                        hero: { ...settings.hero, cta_label: value },
                      },
                      "hero.cta_label"
                    )
                  }
                />
              </Field>
              <Field label="Destino do botão">
                <TextInput
                  value={settings.hero.cta_href}
                  placeholder="/mystore"
                  onChange={(value) =>
                    onChange(
                      {
                        ...settings,
                        hero: { ...settings.hero, cta_href: value },
                      },
                      "hero.cta_href"
                    )
                  }
                />
              </Field>
            </div>
          </div>
        )}

        {selected === "catalog" && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <span className="text-[11.5px] font-medium text-[#3F3F46]">
                Colunas em ecrã grande
              </span>
              <SegmentedControl
                ariaLabel="Número de colunas da coleção"
                value={columns}
                options={[
                  { value: "3", label: "3 colunas" },
                  { value: "4", label: "4 colunas" },
                ]}
                onChange={(value) =>
                  onSectionsChange(
                    patchSection(sections, "featured_collections", {
                      settings: {
                        columns: Number(value),
                        max_collections: Math.min(
                          maxProducts,
                          Number(value) === 3 ? 3 : 4
                        ),
                      },
                    })
                  )
                }
              />
            </div>

            <RangeField
              label="Produtos em destaque"
              value={maxProducts}
              min={3}
              max={4}
              step={1}
              unit="produtos"
              onChange={(value) =>
                onSectionsChange(
                  patchSection(sections, "featured_collections", {
                    settings: { max_collections: value },
                  }),
                  "catalog.max_collections"
                )
              }
            />

            <div className="rounded-2xl border border-[#E7E7EA] bg-[#FAFAFB] p-3.5 text-[10.5px] leading-relaxed text-[#71717A]">
              <span className="flex items-center gap-1.5 font-semibold text-[#3F3F46]">
                <LayoutGrid className="h-3.5 w-3.5" />
                Grelha adaptativa
              </span>
              <p className="mt-1.5">
                No telemóvel, os produtos organizam-se automaticamente em duas
                colunas para manter a leitura confortável.
              </p>
            </div>
          </div>
        )}

        {selected === "editorial" && (
          <div className="flex flex-col gap-4">
            <SwitchRow
              label="Mostrar história da marca"
              description="Uma secção editorial entre os produtos e o rodapé."
              checked={brandStoryEnabled}
              onChange={(checked) =>
                onSectionsChange(
                  patchSection(sections, "brand_story", { enabled: checked })
                )
              }
            />

            {brandStoryEnabled ? (
              <>
                <ImagePicker
                  label="Imagem editorial"
                  options={EDITORIAL_IMAGES}
                  value={settings.editorial.image_url}
                  onChange={(src) =>
                    onChange(
                      {
                        ...settings,
                        editorial: { ...settings.editorial, image_url: src },
                      },
                      "editorial.image_url"
                    )
                  }
                />
                <Field
                  label="Título"
                  count={`${settings.editorial.title.length}/64`}
                >
                  <TextArea
                    rows={2}
                    value={settings.editorial.title}
                    maxLength={64}
                    onChange={(value) =>
                      onChange(
                        {
                          ...settings,
                          editorial: { ...settings.editorial, title: value },
                        },
                        "editorial.title"
                      )
                    }
                  />
                </Field>
                <Field
                  label="Texto"
                  count={`${settings.editorial.body.length}/280`}
                >
                  <TextArea
                    rows={5}
                    value={settings.editorial.body}
                    maxLength={280}
                    onChange={(value) =>
                      onChange(
                        {
                          ...settings,
                          editorial: { ...settings.editorial, body: value },
                        },
                        "editorial.body"
                      )
                    }
                  />
                </Field>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#D4D4D8] bg-[#FAFAFB] px-4 py-5 text-center text-[11.5px] leading-relaxed text-[#71717A]">
                Ative a história da marca para editar a imagem, o título e o
                texto desta secção.
              </div>
            )}
          </div>
        )}

        {selected === "footer" && (
          <div className="flex flex-col gap-4">
            <Field
              label="Direitos de autor"
              count={`${settings.footer.copyright_owner.length}/48`}
            >
              <TextInput
                value={settings.footer.copyright_owner}
                maxLength={48}
                onChange={(value) =>
                  onChange(
                    {
                      ...settings,
                      footer: {
                        ...settings.footer,
                        copyright_owner: value,
                      },
                    },
                    "footer.copyright"
                  )
                }
              />
            </Field>

            <div className="rounded-2xl border border-[#E7E7EA] bg-[#FAFAFB] p-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#52525B] shadow-sm">
                  <Lock className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-[11.5px] font-semibold text-[#27272A]">
                    Assinatura MyShop
                  </p>
                  <p className="text-[10.5px] text-[#8A8A94]">
                    Sempre visível no rodapé.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-[10.5px] leading-relaxed text-[#8A8A94]">
              Os links do rodapé acompanham automaticamente o menu definido no
              cabeçalho.
            </p>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-[#ECECEF] px-4 py-3">
        {isToggleable ? (
          <button
            type="button"
            onClick={toggleVisibility}
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[11.5px] font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
          >
            {isCurrentlyVisible ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Ocultar secção
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                Mostrar secção
              </>
            )}
          </button>
        ) : (
          <p className="flex items-center justify-center gap-1.5 text-[10.5px] text-[#8A8A94]">
            <Lock className="h-3 w-3" />
            Secção estrutural do tema
          </p>
        )}
      </div>
    </div>
  )
}
