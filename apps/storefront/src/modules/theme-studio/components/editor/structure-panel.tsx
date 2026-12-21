"use client"

import type {
  SectionInstance,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import type { PreviewSection } from "@modules/theme-studio/components/storefront-preview"
import {
  BookOpen,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutGrid,
  Megaphone,
  PanelBottom,
  PanelTop,
  Plus,
  type LucideIcon,
} from "lucide-react"
import { useState } from "react"

type StructurePanelProps = {
  settings: ThemeSettings
  sections: SectionInstance[]
  selectedSection: PreviewSection | null
  onSelect: (section: PreviewSection) => void
  onToggleAnnouncement: () => void
  onToggleEditorial: () => void
  onAddNavLink: () => void
}

type GroupId = "header" | "template" | "footer"

const ROW_META: Record<
  PreviewSection,
  { icon: LucideIcon; subtitle: string; toggleable?: boolean }
> = {
  announcement: {
    icon: Megaphone,
    subtitle: "Faixa no topo da loja",
    toggleable: true,
  },
  header: { icon: PanelTop, subtitle: "Marca, menu e pesquisa" },
  hero: { icon: ImageIcon, subtitle: "Destaque principal" },
  catalog: { icon: LayoutGrid, subtitle: "Grelha de produtos" },
  editorial: {
    icon: BookOpen,
    subtitle: "Conteúdo de marca",
    toggleable: true,
  },
  footer: { icon: PanelBottom, subtitle: "Assinatura e informação" },
}

const GROUPS: Array<{
  id: GroupId
  title: string
  rows: Array<{ id: PreviewSection; label: string }>
}> = [
  {
    id: "header",
    title: "Cabeçalho",
    rows: [
      { id: "announcement", label: "Barra de anúncios" },
      { id: "header", label: "Cabeçalho" },
    ],
  },
  {
    id: "template",
    title: "Conteúdo",
    rows: [
      { id: "hero", label: "Hero" },
      { id: "catalog", label: "Coleção em destaque" },
      { id: "editorial", label: "História da marca" },
    ],
  },
  {
    id: "footer",
    title: "Rodapé",
    rows: [{ id: "footer", label: "Rodapé" }],
  },
]

function StructureRow({
  id,
  label,
  selected,
  hidden,
  onSelect,
  onToggle,
}: {
  id: PreviewSection
  label: string
  selected: boolean
  hidden?: boolean
  onSelect: () => void
  onToggle?: () => void
}) {
  const meta = ROW_META[id]
  const Icon = meta.icon

  return (
    <div
      className={`group flex items-center gap-1 rounded-xl px-1 transition-all ${
        selected
          ? "bg-[var(--ed-panel)] shadow-[0_4px_14px_-8px_rgba(23,33,28,0.35)] ring-1 ring-[#2f66f5]/35"
          : "hover:bg-[var(--ed-panel)]"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className="flex min-w-0 flex-1 items-center gap-2.5 py-1.5 pl-1 pr-0.5 text-left outline-none"
      >
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border transition-colors ${
            selected
              ? "border-[#cfdcff] bg-[var(--ed-select-soft)] text-[var(--ed-select)]"
              : "border-[var(--ed-line)] bg-[var(--ed-panel)] text-[var(--ed-ink-soft)] group-hover:text-[var(--ed-ink)]"
          }`}
        >
          <Icon className="h-[17px] w-[17px]" strokeWidth={1.9} />
        </span>

        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-[12.5px] font-semibold tracking-[-0.01em] ${
              hidden
                ? "text-[var(--ed-muted)]"
                : selected
                  ? "text-[var(--ed-ink)]"
                  : "text-[var(--ed-ink)]"
            }`}
          >
            {label}
          </span>
          <span
            className={`mt-0.5 block truncate text-[10.5px] ${
              selected
                ? "font-medium text-[var(--ed-select)]"
                : "text-[var(--ed-muted)]"
            }`}
          >
            {selected
              ? "Em edição"
              : hidden
                ? "Oculta na loja"
                : meta.subtitle}
          </span>
        </span>
      </button>

      {meta.toggleable && onToggle && (
        <button
          type="button"
          aria-label={hidden ? `Mostrar ${label}` : `Ocultar ${label}`}
          title={hidden ? "Mostrar secção" : "Ocultar secção"}
          onClick={onToggle}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
            hidden
              ? "text-[var(--ed-muted)] hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)]"
              : "text-[var(--ed-ink-soft)] hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)]"
          }`}
        >
          {hidden ? (
            <EyeOff className="h-[15px] w-[15px]" strokeWidth={1.9} />
          ) : (
            <Eye className="h-[15px] w-[15px]" strokeWidth={1.9} />
          )}
        </button>
      )}

      <ChevronRight
        className={`mr-1 h-3.5 w-3.5 shrink-0 ${
          selected ? "text-[var(--ed-select)]" : "text-[var(--ed-subtle)]"
        }`}
        strokeWidth={2}
      />
    </div>
  )
}

function AddAction({
  label,
  expanded,
  onClick,
}: {
  label: string
  expanded: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className="mt-1 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--ed-line-strong)] text-[11.5px] font-semibold text-[var(--ed-ink-soft)] transition-colors hover:border-[var(--ed-subtle)] hover:bg-[var(--ed-panel)] hover:text-[var(--ed-ink)]"
    >
      <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
      {label}
    </button>
  )
}

export default function StructurePanel({
  settings,
  sections,
  selectedSection,
  onSelect,
  onToggleAnnouncement,
  onToggleEditorial,
  onAddNavLink,
}: StructurePanelProps) {
  const [addGroup, setAddGroup] = useState<GroupId | null>(null)
  const brandStory = sections.find((section) => section.type === "brand_story")
  const editorialEnabled = brandStory?.enabled ?? true
  const canAddLink = settings.header.nav_links.length < 5

  const isHidden = (id: PreviewSection) => {
    if (id === "announcement") return !settings.announcement.enabled
    if (id === "editorial") return !editorialEnabled
    return false
  }

  const toggleGroup = (group: GroupId) =>
    setAddGroup((current) => (current === group ? null : group))

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <p className="px-1 text-[11px] leading-relaxed text-[var(--ed-muted)]">
          Selecione uma secção para editar. Use o olho para mostrar ou ocultar
          cada bloco na loja.
        </p>

        <div className="mt-3.5 flex flex-col gap-3">
          {GROUPS.map((group) => (
            <section
              key={group.id}
              className="rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-1.5"
            >
              <div className="flex items-center justify-between px-2 pb-1 pt-1.5">
                <h2 className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[var(--ed-subtle)]">
                  {group.title}
                </h2>
                <span className="text-[10px] font-semibold tabular-nums text-[var(--ed-subtle)]">
                  {group.rows.length}
                </span>
              </div>

              <div className="flex flex-col gap-0.5">
                {group.rows.map((row) => (
                  <StructureRow
                    key={row.id}
                    id={row.id}
                    label={row.label}
                    selected={selectedSection === row.id}
                    hidden={isHidden(row.id)}
                    onSelect={() => onSelect(row.id)}
                    onToggle={
                      ROW_META[row.id].toggleable
                        ? row.id === "announcement"
                          ? onToggleAnnouncement
                          : onToggleEditorial
                        : undefined
                    }
                  />
                ))}
              </div>

              {group.id === "header" && (
                <>
                  <AddAction
                    label="Adicionar link ao menu"
                    expanded={addGroup === "header"}
                    onClick={() => {
                      if (canAddLink) {
                        onAddNavLink()
                        setAddGroup(null)
                      } else {
                        toggleGroup("header")
                      }
                    }}
                  />
                  {addGroup === "header" && (
                    <div className="mt-1.5 rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] px-3 py-2.5 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                      O menu já tem 5 links, o máximo deste tema. Remova um link
                      nas definições do Cabeçalho para adicionar outro.
                    </div>
                  )}
                </>
              )}

              {group.id === "template" && (
                <>
                  <AddAction
                    label="Adicionar secção"
                    expanded={addGroup === "template"}
                    onClick={() => toggleGroup("template")}
                  />
                  {addGroup === "template" && (
                    <div className="mt-1.5 overflow-hidden rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)]">
                      {!editorialEnabled ? (
                        <button
                          type="button"
                          onClick={() => {
                            onToggleEditorial()
                            setAddGroup(null)
                          }}
                          className="flex w-full items-center gap-2.5 px-2.5 py-2.5 text-left transition-colors hover:bg-[var(--ed-panel-soft)]"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--ed-select-soft)] text-[var(--ed-select)]">
                            <BookOpen className="h-4 w-4" strokeWidth={1.9} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[11.5px] font-semibold text-[var(--ed-ink)]">
                              História da marca
                            </span>
                            <span className="mt-0.5 block truncate text-[10px] text-[var(--ed-muted)]">
                              Imagem e texto editorial
                            </span>
                          </span>
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--ed-line)] text-[var(--ed-ink-soft)]">
                            <Plus className="h-3 w-3" strokeWidth={2.2} />
                          </span>
                        </button>
                      ) : (
                        <p className="flex items-center gap-2 px-3 py-3 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-[var(--ed-brand)]"
                            strokeWidth={2.4}
                          />
                          Este tema já usa todas as secções disponíveis.
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              {group.id === "footer" && (
                <>
                  <AddAction
                    label="Adicionar secção"
                    expanded={addGroup === "footer"}
                    onClick={() => toggleGroup("footer")}
                  />
                  {addGroup === "footer" && (
                    <div className="mt-1.5 rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] px-3 py-2.5 text-[10.5px] leading-relaxed text-[var(--ed-muted)]">
                      O rodapé é obrigatório para manter a assinatura MyShop
                      visível em todas as lojas.
                    </div>
                  )}
                </>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
