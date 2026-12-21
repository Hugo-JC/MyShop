"use client"

import type {
  SectionInstance,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import type { PreviewSection } from "@modules/theme-studio/components/storefront-preview"
import {
  BookOpen,
  ChevronRight,
  Eye,
  EyeOff,
  Home,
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
  { icon: LucideIcon; toggleable?: boolean }
> = {
  announcement: { icon: Megaphone, toggleable: true },
  header: { icon: PanelTop },
  hero: { icon: ImageIcon },
  catalog: { icon: LayoutGrid },
  editorial: { icon: BookOpen, toggleable: true },
  footer: { icon: PanelBottom },
}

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
      className={`group flex items-center gap-1 rounded-[10px] pr-1 transition-colors ${
        selected
          ? "bg-[#EEF4FF] text-[#1D4ED8]"
          : "text-[#2F2F34] hover:bg-[#F5F5F7]"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className="flex h-9 min-w-0 flex-1 items-center gap-2.5 px-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2F6BFF]"
      >
        <Icon
          className={`h-[15px] w-[15px] shrink-0 ${
            selected ? "text-[#1D4ED8]" : "text-[#71717A]"
          }`}
          strokeWidth={1.9}
        />
        <span
          className={`truncate text-[12px] ${
            selected ? "font-semibold" : "font-medium"
          } ${hidden ? "opacity-[0.55]" : ""}`}
        >
          {label}
        </span>
        {hidden && (
          <span className="ml-auto shrink-0 text-[9px] font-medium uppercase tracking-[0.06em] text-[#A1A1AA]">
            Oculta
          </span>
        )}
      </button>

      {meta.toggleable && onToggle && (
        <button
          type="button"
          aria-label={hidden ? `Mostrar ${label}` : `Ocultar ${label}`}
          title={hidden ? "Mostrar secção" : "Ocultar secção"}
          onClick={onToggle}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
            hidden
              ? "text-[#A1A1AA] hover:bg-white hover:text-[#27272A]"
              : "text-[#A1A1AA] opacity-100 hover:bg-white hover:text-[#27272A] sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          }`}
        >
          {hidden ? (
            <EyeOff className="h-[14px] w-[14px]" />
          ) : (
            <Eye className="h-[14px] w-[14px]" />
          )}
        </button>
      )}
    </div>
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

  const groupToggle = (group: GroupId) =>
    setAddGroup((current) => (current === group ? null : group))

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex h-[52px] shrink-0 items-center gap-2 border-b border-[#ECECEF] px-4">
        <Home className="h-4 w-4 text-[#52525B]" />
        <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-[#18181B]">
          Página inicial
        </h2>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <div className="flex flex-col gap-5">
          <section>
            <h3 className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8A8A94]">
              Cabeçalho
            </h3>
            <div className="flex flex-col gap-0.5">
              <StructureRow
                id="announcement"
                label="Barra de anúncios"
                selected={selectedSection === "announcement"}
                hidden={!settings.announcement.enabled}
                onSelect={() => onSelect("announcement")}
                onToggle={onToggleAnnouncement}
              />
              <StructureRow
                id="header"
                label="Cabeçalho"
                selected={selectedSection === "header"}
                onSelect={() => onSelect("header")}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (canAddLink) {
                  onAddNavLink()
                } else {
                  groupToggle("header")
                }
              }}
              aria-expanded={addGroup === "header"}
              className="mt-2 inline-flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[11.5px] font-semibold text-[#2F6BFF] transition-colors hover:bg-[#F3F7FF]"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full border border-current">
                <Plus className="h-2.5 w-2.5" strokeWidth={2.4} />
              </span>
              Adicionar link ao menu
            </button>
            {addGroup === "header" && (
              <div className="mt-1.5 rounded-xl border border-[#E7E7EA] bg-[#FAFAFB] p-3 text-[10.5px] leading-relaxed text-[#71717A]">
                O menu já tem 5 links, o máximo deste tema. Remova um link nas
                definições do Cabeçalho para adicionar outro.
              </div>
            )}
          </section>

          <section className="border-t border-[#EFEFF2] pt-4">
            <h3 className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8A8A94]">
              Modelo
            </h3>
            <div className="flex flex-col gap-0.5">
              <StructureRow
                id="hero"
                label="Hero"
                selected={selectedSection === "hero"}
                onSelect={() => onSelect("hero")}
              />
              <StructureRow
                id="catalog"
                label="Coleção em destaque"
                selected={selectedSection === "catalog"}
                onSelect={() => onSelect("catalog")}
              />
              <StructureRow
                id="editorial"
                label="História da marca"
                selected={selectedSection === "editorial"}
                hidden={!editorialEnabled}
                onSelect={() => onSelect("editorial")}
                onToggle={onToggleEditorial}
              />
            </div>
            <button
              type="button"
              onClick={() => groupToggle("template")}
              aria-expanded={addGroup === "template"}
              className="mt-2 inline-flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[11.5px] font-semibold text-[#2F6BFF] transition-colors hover:bg-[#F3F7FF]"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full border border-current">
                <Plus className="h-2.5 w-2.5" strokeWidth={2.4} />
              </span>
              Adicionar secção
            </button>
            {addGroup === "template" && (
              <div className="mt-1.5 overflow-hidden rounded-xl border border-[#E7E7EA] bg-white">
                {!editorialEnabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleEditorial()
                      setAddGroup(null)
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[11.5px] font-medium text-[#27272A] transition-colors hover:bg-[#F7F7F8]"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3F0FF] text-[#6D4AFF]">
                      <BookOpen className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        História da marca
                      </span>
                      <span className="block text-[10px] text-[#8A8A94]">
                        Imagem + texto editorial
                      </span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[#A1A1AA]" />
                  </button>
                ) : (
                  <p className="px-3 py-2.5 text-[10.5px] leading-relaxed text-[#71717A]">
                    Todas as secções disponíveis neste tema já estão ativas.
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="border-t border-[#EFEFF2] pt-4">
            <h3 className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8A8A94]">
              Rodapé
            </h3>
            <div className="flex flex-col gap-0.5">
              <StructureRow
                id="footer"
                label="Rodapé"
                selected={selectedSection === "footer"}
                onSelect={() => onSelect("footer")}
              />
            </div>
            <button
              type="button"
              onClick={() => groupToggle("footer")}
              aria-expanded={addGroup === "footer"}
              className="mt-2 inline-flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[11.5px] font-semibold text-[#2F6BFF] transition-colors hover:bg-[#F3F7FF]"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full border border-current">
                <Plus className="h-2.5 w-2.5" strokeWidth={2.4} />
              </span>
              Adicionar secção
            </button>
            {addGroup === "footer" && (
              <div className="mt-1.5 rounded-xl border border-[#E7E7EA] bg-[#FAFAFB] p-3 text-[10.5px] leading-relaxed text-[#71717A]">
                O rodapé é obrigatório para manter a assinatura MyShop visível
                em todas as lojas.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
