import { useRef } from "react"
import { Bold, Italic, List, ListOrdered, Underline } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Escreva uma descrição clara para os clientes...",
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  const wrapSelection = (prefix: string, suffix = prefix) => {
    const el = ref.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.slice(start, end)
    const next =
      value.slice(0, start) + prefix + selected + suffix + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + prefix.length, end + prefix.length)
    })
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border-base bg-surface shadow-[inset_0_1px_1px_rgba(0,0,0,0.03)] focus-within:border-interactive focus-within:ring-2 focus-within:ring-interactive/20">
      <div className="flex items-center gap-0.5 border-b border-border-subtle bg-surface-subtle/70 px-2 py-1.5">
        <button
          type="button"
          title="Negrito"
          onClick={() => wrapSelection("**")}
          className="rounded p-1.5 text-fg-subtle hover:bg-surface-hover hover:text-fg-base cursor-pointer"
        >
          <Bold className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          title="Itálico"
          onClick={() => wrapSelection("_")}
          className="rounded p-1.5 text-fg-subtle hover:bg-surface-hover hover:text-fg-base cursor-pointer"
        >
          <Italic className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          title="Sublinhado"
          onClick={() => wrapSelection("<u>", "</u>")}
          className="rounded p-1.5 text-fg-subtle hover:bg-surface-hover hover:text-fg-base cursor-pointer"
        >
          <Underline className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
        <span className="mx-1 h-4 w-px bg-border-base" />
        <button
          type="button"
          title="Lista"
          onClick={() => wrapSelection("\n- ", "")}
          className="rounded p-1.5 text-fg-subtle hover:bg-surface-hover hover:text-fg-base cursor-pointer"
        >
          <List className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          title="Lista numerada"
          onClick={() => wrapSelection("\n1. ", "")}
          className="rounded p-1.5 text-fg-subtle hover:bg-surface-hover hover:text-fg-base cursor-pointer"
        >
          <ListOrdered className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>
      <Textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-[120px] rounded-none border-0 shadow-none focus:ring-0"
      />
    </div>
  )
}
