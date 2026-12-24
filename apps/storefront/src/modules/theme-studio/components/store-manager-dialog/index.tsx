"use client"

import type { AdminMyshopStoreDTO } from "@lib/data/themes"
import type { StudioThemeItem } from "@modules/theme-studio/lib/types"
import {
  findDuplicateStoreName,
  slugifyStoreName,
  validateExplicitStoreSlug,
} from "@lib/tenant"
import { useModalDialog } from "@modules/theme-studio/lib/use-modal-dialog"
import {
  Check,
  ChevronRight,
  Globe2,
  Plus,
  Search,
  Store,
  X,
} from "lucide-react"
import React, { useMemo, useRef, useState } from "react"

type StoreManagerDialogProps = {
  stores: AdminMyshopStoreDTO[]
  activeStore: AdminMyshopStoreDTO | null
  themes: StudioThemeItem[]
  isPending: boolean
  error?: string | null
  onClose: () => void
  onSelectStore: (store: AdminMyshopStoreDTO) => void
  onCreateStore: (input: {
    name: string
    slug: string
    primary_domain: string
    theme_id: string
  }) => void
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

export default function StoreManagerDialog({
  stores,
  activeStore,
  themes,
  isPending,
  error,
  onClose,
  onSelectStore,
  onCreateStore,
}: StoreManagerDialogProps) {
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState("")
  const [slug, setSlug] = useState("")
  const [slugTouched, setSlugTouched] = useState(false)
  const [themeId, setThemeId] = useState(themes[0]?.theme_id ?? "sky-blue")
  const searchRef = useRef<HTMLInputElement>(null)
  const dialogRef = useModalDialog<HTMLDivElement>(onClose, {
    initialFocus: searchRef,
  })

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return stores
    return stores.filter(
      (store) =>
        store.name.toLowerCase().includes(q) ||
        store.slug.toLowerCase().includes(q)
    )
  }, [query, stores])

  const cleanedName = name.trim().replace(/\s+/g, " ")
  const nameConflict = useMemo(
    () =>
      cleanedName ? findDuplicateStoreName(cleanedName, stores) : null,
    [cleanedName, stores]
  )
  const slugValidation = useMemo(
    () => (slug.trim() ? validateExplicitStoreSlug(slug) : null),
    [slug]
  )
  const slugConflict = Boolean(
    slugValidation?.valid &&
      stores.some(
        (store) => store.slug.toLowerCase() === slugValidation.normalized
      )
  )
  const canCreate = Boolean(
    cleanedName.length >= 2 &&
      !nameConflict &&
      slugValidation?.valid &&
      !slugConflict
  )

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!canCreate || !slugValidation?.valid) return
    onCreateStore({
      name: cleanedName,
      slug: slugValidation.normalized,
      primary_domain: `${slugValidation.normalized}.myshop.local`,
      theme_id: themeId,
    })
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/[0.45] p-3 backdrop-blur-[3px] sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="store-manager-title"
        aria-describedby="store-manager-desc"
        className="flex max-h-[88vh] w-full max-w-[620px] flex-col overflow-hidden rounded-[24px] border border-white/50 bg-white shadow-[0_36px_100px_-28px_rgba(15,23,42,0.55)] outline-none"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#ECECEF] px-5 py-4 sm:px-6">
          <div>
            <h2
              id="store-manager-title"
              className="text-[17px] font-semibold tracking-[-0.025em] text-[#18181B]"
            >
              Lojas
            </h2>
            <p id="store-manager-desc" className="mt-0.5 text-[11.5px] text-[#71717A]">
              Escolha a loja que quer personalizar ou crie uma nova identidade.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar lojas"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#52525B] transition-colors hover:bg-[#F4F4F5]"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8A94]" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Pesquisar lojas"
                placeholder="Pesquisar por nome ou endereço..."
                className="h-10 w-full rounded-xl border border-[#E4E4E8] bg-[#FAFAFB] pl-9 pr-3 text-[12.5px] text-[#18181B] outline-none transition placeholder:text-[#A1A1AA] focus:border-[#2F6BFF] focus:bg-white focus:ring-2 focus:ring-[#2F6BFF]/10"
              />
            </div>
            <button
              type="button"
              onClick={() => setCreating((value) => !value)}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[11.5px] font-semibold transition-colors ${
                creating
                  ? "bg-[#F3F3F5] text-[#3F3F46] hover:bg-[#E9E9EC]"
                  : "bg-[#18181B] text-white hover:bg-[#2A2A2E]"
              }`}
            >
              {creating ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  Cancelar
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  Nova loja
                </>
              )}
            </button>
          </div>

          {creating && (
            <form
              onSubmit={handleSubmit}
              className="mt-4 rounded-2xl border border-[#E7E7EA] bg-[#FAFAFB] p-4"
            >
              <p className="text-[12px] font-semibold text-[#18181B]">
                Criar uma nova loja
              </p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#8A8A94]">
                Cada loja recebe o seu próprio endereço, catálogo e identidade
                visual.
              </p>

              <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-[#3F3F46]">
                    Nome da loja
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    placeholder="Ex: CapShop"
                    onChange={(event) => {
                      const next = event.target.value
                      setName(next)
                      if (!slugTouched) setSlug(slugifyStoreName(next))
                    }}
                    className="h-9 w-full rounded-xl border border-[#E4E4E8] bg-white px-3 text-[12px] text-[#18181B] outline-none focus:border-[#2F6BFF] focus:ring-2 focus:ring-[#2F6BFF]/10"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-[#3F3F46]">
                    Endereço
                  </span>
                  <div className="flex h-9 items-center overflow-hidden rounded-xl border border-[#E4E4E8] bg-white focus-within:border-[#2F6BFF] focus-within:ring-2 focus-within:ring-[#2F6BFF]/10">
                    <span className="pl-3 text-[11px] text-[#8A8A94]">
                      /</span>
                    <input
                      type="text"
                      required
                      value={slug}
                      placeholder="capshop"
                      onChange={(event) => {
                        setSlugTouched(true)
                        setSlug(
                          event.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, "")
                        )
                      }}
                      className="h-full min-w-0 flex-1 bg-transparent px-1 pr-3 text-[12px] text-[#18181B] outline-none"
                    />
                  </div>
                </label>
              </div>

              {nameConflict && (
                <p className="mt-2 text-[10.5px] font-medium text-[#B91C1C]">
                  O nome &ldquo;{cleanedName}&rdquo; já pertence a{" "}
                  {nameConflict.name}.
                </p>
              )}
              {slugValidation && !slugValidation.valid && (
                <p className="mt-2 text-[10.5px] font-medium text-[#B91C1C]">
                  {slugValidation.reason}
                </p>
              )}
              {slugConflict && (
                <p className="mt-2 text-[10.5px] font-medium text-[#B91C1C]">
                  Já existe uma loja em /{slug}.
                </p>
              )}

              <div className="mt-3">
                <span className="text-[11px] font-medium text-[#3F3F46]">
                  Tema inicial
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {themes.map((theme) => {
                    const active = themeId === theme.theme_id
                    return (
                      <button
                        key={theme.theme_id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setThemeId(theme.theme_id)}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[10.5px] font-semibold transition-all ${
                          active
                            ? "border-[#2F6BFF] bg-[#F5F8FF] text-[#1D4ED8]"
                            : "border-[#E4E4E8] bg-white text-[#52525B] hover:border-[#CFCFD6]"
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-black/10"
                          style={{
                            background:
                              theme.default_settings.tokens.accent_primary,
                          }}
                        />
                        <span className="truncate">{theme.name}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="h-9 rounded-xl px-3.5 text-[11.5px] font-semibold text-[#52525B] transition-colors hover:bg-[#EEEEF0]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!canCreate || isPending}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isPending && (
                    <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-white/[0.35] border-t-white" />
                  )}
                  Criar loja
                </button>
              </div>
            </form>
          )}

          {error && (
            <div className="mt-3 rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-[11.5px] font-medium text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2">
            {filtered.map((store) => {
              const active = store.id === activeStore?.id
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => onSelectStore(store)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                    active
                      ? "border-[#2F6BFF] bg-[#F7F9FF] shadow-[0_0_0_3px_rgba(47,107,255,0.08)]"
                      : "border-[#E7E7EA] bg-white hover:border-[#CFCFD6] hover:bg-[#FAFAFB]"
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[12px] font-semibold ${
                      active
                        ? "bg-[#2F6BFF] text-white"
                        : "bg-[#F1F1F3] text-[#52525B]"
                    }`}
                  >
                    {initials(store.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[12.5px] font-semibold text-[#18181B]">
                        {store.name}
                      </span>
                      {active && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-semibold text-[#166534]">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          Ativa
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] text-[#8A8A94]">
                      <Globe2 className="h-3 w-3 shrink-0" />
                      myshop.ao/{store.slug} ·{" "}
                      {store.installation?.theme_id ?? "sem tema"}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#A1A1AA]" />
                </button>
              )
            })}
            {filtered.length === 0 && (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#D8D8DD] px-4 py-8 text-center">
                <Store className="h-5 w-5 text-[#A1A1AA]" />
                <p className="text-[12px] font-medium text-[#52525B]">
                  Nenhuma loja encontrada
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
