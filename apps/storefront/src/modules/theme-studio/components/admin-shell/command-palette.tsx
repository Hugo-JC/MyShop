"use client"

import { useModalDialog } from "@modules/theme-studio/lib/use-modal-dialog"
import { ChevronRight, Command, Search, type LucideIcon } from "lucide-react"
import { useMemo, useRef } from "react"

export type CommandAction = {
  id: string
  label: string
  group: string
  keywords?: string
  icon: LucideIcon
  onSelect: () => void
}

type CommandPaletteProps = {
  commands: CommandAction[]
  query: string
  storeCount: number
  onQueryChange: (value: string) => void
  onSelect: (command: CommandAction) => void
  onClose: () => void
}

export default function CommandPalette({
  commands,
  query,
  storeCount,
  onQueryChange,
  onSelect,
  onClose,
}: CommandPaletteProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useModalDialog<HTMLDivElement>(onClose, {
    initialFocus: inputRef,
  })

  const groupedCommands = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = q
      ? commands.filter((command) =>
          `${command.label} ${command.group} ${command.keywords ?? ""}`
            .toLowerCase()
            .includes(q)
        )
      : commands
    const groups = new Map<string, CommandAction[]>()
    for (const command of filtered) {
      const list = groups.get(command.group) ?? []
      list.push(command)
      groups.set(command.group, list)
    }
    return Array.from(groups.entries())
  }, [commands, query])

  return (
    <div
      className="fixed inset-0 z-[320] flex items-start justify-center bg-black/[0.35] px-4 pt-[12vh] backdrop-blur-[2px]"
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
        aria-label="Pesquisar na MyShop"
        className="w-full max-w-[620px] overflow-hidden rounded-[22px] border border-white/60 bg-white shadow-[0_32px_90px_-24px_rgba(15,23,42,0.45)] outline-none"
      >
        <div className="flex items-center gap-3 border-b border-[#EFEFF2] px-4 py-3.5">
          <Search className="h-[18px] w-[18px] shrink-0 text-[#71717A]" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            aria-label="Pesquisar comandos da loja virtual"
            placeholder="Pesquisar na loja virtual..."
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[#18181B] outline-none placeholder:text-[#A1A1AA]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pesquisa"
            className="rounded-lg border border-[#E4E4E7] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A]"
          >
            ESC
          </button>
        </div>
        <div className="max-h-[54vh] overflow-y-auto p-2">
          {groupedCommands.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F4F4F5] text-[#71717A]">
                <Search className="h-4 w-4" />
              </span>
              <p className="text-[13px] font-medium text-[#27272A]">
                Sem resultados para &ldquo;{query}&rdquo;
              </p>
              <p className="text-[11.5px] text-[#71717A]">
                Tente um nome de secção, tema ou loja.
              </p>
            </div>
          ) : (
            groupedCommands.map(([group, items]) => (
              <div key={group} className="mb-1.5 last:mb-0">
                <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#A1A1AA]">
                  {group}
                </div>
                {items.map((command) => {
                  const Icon = command.icon
                  return (
                    <button
                      key={command.id}
                      type="button"
                      onClick={() => onSelect(command)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-[#27272A] transition-colors hover:bg-[#F4F4F5]"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F4F4F5] text-[#52525B]">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {command.label}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#C4C4CC]" />
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>
        <div className="flex items-center justify-between border-t border-[#EFEFF2] bg-[#FAFAFB] px-4 py-2.5 text-[10.5px] text-[#8A8A94]">
          <span className="inline-flex items-center gap-1.5">
            <Command className="h-3 w-3" />
            Atalho rápido
          </span>
          <span>{storeCount} lojas disponíveis</span>
        </div>
      </div>
    </div>
  )
}
