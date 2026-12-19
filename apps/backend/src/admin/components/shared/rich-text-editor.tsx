import * as React from "react"
import { Bold, Heading2, Italic, Link2, List, ListOrdered } from "lucide-react"
import { cn } from "../../lib/utils"
import { Textarea } from "../ui/textarea"

export interface RichTextEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}

export const RichTextEditor = ({
  value,
  onChange,
  placeholder = "Escreva uma descrição detalhada do produto...",
  className,
}: RichTextEditorProps) => {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)

  const insertToken = (prefix: string, suffix = "") => {
    const el = textareaRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.slice(start, end) || "texto"
    const next =
      value.slice(0, start) + prefix + selected + suffix + value.slice(end)
    onChange(next)
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-field)] focus-within:border-[var(--border-interactive)] focus-within:ring-2 focus-within:ring-[var(--border-interactive)]/25",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] px-2 py-1.5">
        <button
          type="button"
          title="Título de secção"
          aria-label="Título de secção"
          onClick={() => insertToken("## ")}
          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)] cursor-pointer"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Negrito"
          aria-label="Negrito"
          onClick={() => insertToken("**", "**")}
          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)] cursor-pointer"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Itálico"
          aria-label="Itálico"
          onClick={() => insertToken("_", "_")}
          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)] cursor-pointer"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <span className="mx-1 h-4 w-px bg-[var(--border-base)]" />
        <button
          type="button"
          title="Lista"
          aria-label="Lista"
          onClick={() => insertToken("\n- ")}
          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)] cursor-pointer"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Lista numerada"
          aria-label="Lista numerada"
          onClick={() => insertToken("\n1. ")}
          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)] cursor-pointer"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Inserir ligação"
          aria-label="Inserir ligação"
          onClick={() => insertToken("[", "](https://)")}
          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)] cursor-pointer"
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <Textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-[130px] rounded-none border-0 focus-visible:ring-0"
      />
    </div>
  )
}
