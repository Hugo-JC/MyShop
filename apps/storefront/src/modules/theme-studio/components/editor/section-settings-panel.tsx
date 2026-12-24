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
import {
  readEditorialContent,
  SECTION_CONTENT_DEFAULTS,
} from "@lib/theme-engine/elements"
import type { PreviewSection } from "@modules/theme-studio/components/storefront-preview"
import {
  EDITORIAL_IMAGES,
  HERO_IMAGES,
  HERO_LAYOUT_OPTIONS,
} from "@modules/theme-studio/lib/theme-presets"
import {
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
import type { ReactNode } from "react"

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

function SettingGroup({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-3.5">
      <div className="mb-3">
        <h3 className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[var(--ed-subtle)]">
          {title}
        </h3>
        {description && (
          <p className="mt-1 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
            {description}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-3.5">{children}</div>
    </section>
  )
}

const NAV_LABEL_CLASS =
  "h-9 min-w-0 flex-1 rounded-[10px] border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] px-2.5 text-[11.5px] font-semibold text-[var(--ed-ink)] outline-none transition focus:border-[#2f66f5] focus:bg-[var(--ed-panel)] focus:ring-[3px] focus:ring-[#2f66f5]/15"

const NAV_URL_CLASS =
  "mt-1.5 h-8 w-full rounded-[10px] border border-[var(--ed-line)] bg-[var(--ed-panel)] px-2.5 font-mono text-[10.5px] text-[var(--ed-ink-soft)] outline-none transition focus:border-[#2f66f5] focus:ring-[3px] focus:ring-[#2f66f5]/15"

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
  const columns = Number(catalogSection?.settings.columns ?? 3) === 4 ? "4" : "3"
  const maxProducts = Math.min(
    8,
    Math.max(2, Math.round(Number(catalogSection?.settings.max_collections ?? 3)))
  )
  const isToggleable = selected === "announcement" || selected === "editorial"

  const catalogStored = (catalogSection?.settings ?? {}) as Record<string, unknown>
  const catalogEyebrow =
    typeof catalogStored.eyebrow === "string" ? catalogStored.eyebrow : ""
  const catalogTitle =
    typeof catalogStored.title === "string"
      ? catalogStored.title
      : SECTION_CONTENT_DEFAULTS.featured_collections.title
  const catalogSubtitle =
    typeof catalogStored.subtitle === "string" ? catalogStored.subtitle : ""
  const catalogCtaLabel =
    typeof catalogStored.cta_label === "string"
      ? catalogStored.cta_label
      : SECTION_CONTENT_DEFAULTS.featured_collections.cta_label
  const editorialContent = readEditorialContent(sections)
  const storyStored = (brandStory?.settings ?? {}) as Record<string, unknown>
  const editorialEyebrow =
    typeof storyStored.eyebrow === "string" ? storyStored.eyebrow : ""
  const editorialCta =
    typeof storyStored.cta_label === "string"
      ? storyStored.cta_label
      : editorialContent.ctaLabel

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
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader
        icon={Icon}
        title={meta.label}
        subtitle={meta.subtitle}
        onBack={onClose}
        backLabel="Estrutura"
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="flex flex-col gap-3.5">
          {selected === "announcement" && (
            <>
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

              <SettingGroup title="Conteúdo da barra">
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
              </SettingGroup>
            </>
          )}

          {selected === "header" && (
            <>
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

              <SettingGroup
                title="Menu principal"
                description="Entre 3 e 5 links. O primeiro aparece destacado na loja."
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-[var(--ed-ink-soft)]">
                    Links do menu
                  </span>
                  <span className="rounded-md border border-[var(--ed-line)] bg-[var(--ed-panel)] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--ed-muted)]">
                    {settings.header.nav_links.length}/5
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {settings.header.nav_links.map((link, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] p-2"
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
                          className={NAV_LABEL_CLASS}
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
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ed-muted)] transition-colors hover:bg-[#fef2f2] hover:text-[var(--ed-danger)] disabled:cursor-not-allowed disabled:opacity-30"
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
                        className={NAV_URL_CLASS}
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
                            createNextUniqueNavLink(
                              settings.header.nav_links
                            ),
                          ],
                        },
                      })
                    }
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--ed-line-strong)] text-[11.5px] font-semibold text-[var(--ed-ink-soft)] transition-colors hover:border-[var(--ed-subtle)] hover:bg-[var(--ed-panel)]"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                    Adicionar link
                  </button>
                )}
              </SettingGroup>
            </>
          )}

          {selected === "hero" && (
            <>
              <SettingGroup title="Composição">
                <div className="flex flex-col gap-2">
                  <span className="text-[12px] font-semibold text-[var(--ed-ink-soft)]">
                    Layout do destaque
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
                  <p className="text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                    {
                      HERO_LAYOUT_OPTIONS.find(
                        (option) => option.id === settings.hero.layout_variant
                      )?.description
                    }
                  </p>
                </div>
              </SettingGroup>

              <SettingGroup title="Imagem de fundo">
                <ImagePicker
                  label="Imagens disponíveis"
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
              </SettingGroup>

              <SettingGroup title="Conteúdo">
                <div className="grid grid-cols-2 gap-2.5">
                  <Field
                    label="Sobretítulo"
                    count={`${settings.hero.eyebrow.length}/40`}
                  >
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
                  <Field
                    label="Selo"
                    count={`${(settings.hero.badge ?? "").length}/32`}
                  >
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
              </SettingGroup>

              <SettingGroup title="Botão principal">
                <div className="grid grid-cols-2 gap-2.5">
                  <Field
                    label="Texto do botão"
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
                  <Field label="Destino">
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
              </SettingGroup>
            </>
          )}

          {selected === "catalog" && (
            <>
              <SettingGroup
                title="Conteúdo da coleção"
                description="Estes textos aparecem na montra real da loja, tal como os edita aqui."
              >
                <Field
                  label="Sobretítulo"
                  count={`${catalogEyebrow.length}/40`}
                >
                  <TextInput
                    value={catalogEyebrow}
                    maxLength={40}
                    placeholder="Opcional. Ex: Curadoria da loja"
                    onChange={(value) =>
                      onSectionsChange(
                        patchSection(sections, "featured_collections", {
                          settings: { eyebrow: value },
                        }),
                        "catalog.eyebrow"
                      )
                    }
                  />
                </Field>
                <Field label="Título" count={`${catalogTitle.length}/64`}>
                  <TextInput
                    value={catalogTitle}
                    maxLength={64}
                    onChange={(value) =>
                      onSectionsChange(
                        patchSection(sections, "featured_collections", {
                          settings: { title: value },
                        }),
                        "catalog.title"
                      )
                    }
                  />
                </Field>
                <Field
                  label="Descrição"
                  count={`${catalogSubtitle.length}/140`}
                >
                  <TextArea
                    rows={2}
                    value={catalogSubtitle}
                    maxLength={140}
                    placeholder="Opcional. Uma frase sobre a seleção."
                    onChange={(value) =>
                      onSectionsChange(
                        patchSection(sections, "featured_collections", {
                          settings: { subtitle: value },
                        }),
                        "catalog.subtitle"
                      )
                    }
                  />
                </Field>
                <Field
                  label="Texto do link"
                  count={`${catalogCtaLabel.length}/24`}
                >
                  <TextInput
                    value={catalogCtaLabel}
                    maxLength={24}
                    onChange={(value) =>
                      onSectionsChange(
                        patchSection(sections, "featured_collections", {
                          settings: { cta_label: value },
                        }),
                        "catalog.cta"
                      )
                    }
                  />
                </Field>
              </SettingGroup>

              <SettingGroup title="Grelha de produtos">
                <div className="flex flex-col gap-2">
                  <span className="text-[12px] font-semibold text-[var(--ed-ink-soft)]">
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
                          settings: { columns: Number(value) },
                        })
                      )
                    }
                  />
                </div>

                <RangeField
                  label="Produtos em destaque"
                  value={maxProducts}
                  min={2}
                  max={8}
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
              </SettingGroup>

              <div className="rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel)] p-3.5">
                <span className="flex items-center gap-2 text-[11.5px] font-semibold text-[var(--ed-ink)]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--ed-select-soft)] text-[var(--ed-select)]">
                    <LayoutGrid className="h-4 w-4" strokeWidth={1.9} />
                  </span>
                  Grelha adaptativa
                </span>
                <p className="mt-2.5 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                  Em ecrãs mais estreitos, os produtos organizam-se
                  automaticamente em duas colunas para manter a leitura
                  confortável.
                </p>
              </div>
            </>
          )}

          {selected === "editorial" && (
            <>
              <SwitchRow
                label="Mostrar história da marca"
                description="Uma secção editorial entre os produtos e o rodapé."
                checked={brandStoryEnabled}
                onChange={(checked) =>
                  onSectionsChange(
                    patchSection(sections, "brand_story", {
                      enabled: checked,
                    })
                  )
                }
              />

              {brandStoryEnabled ? (
                <>
                  <SettingGroup title="Imagem editorial">
                    <ImagePicker
                      label="Imagens disponíveis"
                      options={EDITORIAL_IMAGES}
                      value={settings.editorial.image_url}
                      onChange={(src) =>
                        onChange(
                          {
                            ...settings,
                            editorial: {
                              ...settings.editorial,
                              image_url: src,
                            },
                          },
                          "editorial.image_url"
                        )
                      }
                    />
                  </SettingGroup>

                  <SettingGroup title="Texto">
                    <Field
                      label="Sobretítulo"
                      count={`${editorialEyebrow.length}/40`}
                    >
                      <TextInput
                        value={editorialEyebrow}
                        maxLength={40}
                        placeholder={`Sobre ${settings.brand.store_name}`}
                        onChange={(value) =>
                          onSectionsChange(
                            patchSection(sections, "brand_story", {
                              settings: { eyebrow: value },
                            }),
                            "editorial.eyebrow"
                          )
                        }
                      />
                    </Field>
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
                              editorial: {
                                ...settings.editorial,
                                title: value,
                              },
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
                              editorial: {
                                ...settings.editorial,
                                body: value,
                              },
                            },
                            "editorial.body"
                          )
                        }
                      />
                    </Field>
                    <Field
                      label="Texto do botão"
                      count={`${editorialCta.length}/32`}
                    >
                      <TextInput
                        value={editorialCta}
                        maxLength={32}
                        onChange={(value) =>
                          onSectionsChange(
                            patchSection(sections, "brand_story", {
                              settings: { cta_label: value },
                            }),
                            "editorial.cta"
                          )
                        }
                      />
                    </Field>
                  </SettingGroup>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-[var(--ed-line-strong)] bg-[var(--ed-panel-soft)] px-4 py-5 text-center text-[11.5px] leading-relaxed text-[var(--ed-muted)]">
                  Ative a história da marca para editar a imagem, o título e o
                  texto desta secção.
                </div>
              )}
            </>
          )}

          {selected === "footer" && (
            <>
              <SettingGroup title="Informação legal">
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
              </SettingGroup>

              <div className="rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel)] p-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--ed-brand-soft)] text-[var(--ed-brand)]">
                    <Lock className="h-4 w-4" strokeWidth={1.9} />
                  </span>
                  <div>
                    <p className="text-[11.5px] font-semibold text-[var(--ed-ink)]">
                      Assinatura MyShop
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-[var(--ed-muted)]">
                      Sempre visível no rodapé.
                    </p>
                  </div>
                </div>
                <p className="mt-3 border-t border-[var(--ed-line)] pt-3 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                  Os links do rodapé acompanham automaticamente o menu definido
                  no cabeçalho.
                </p>
              </div>
            </>
          )}

          {!isToggleable && (
            <p className="flex items-center justify-center gap-1.5 pb-1 pt-0.5 text-[10.5px] text-[var(--ed-subtle)]">
              <Lock className="h-3 w-3" />
              Secção estrutural do tema
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
