"use client"

import type {
  ElementAlignment,
  ElementFont,
  ElementStyle,
} from "@lib/theme-engine/contracts"
import type { EditableElementDef } from "@lib/theme-engine/elements"
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CaseUpper,
  Check,
  Minus,
  PencilLine,
  Plus,
  RotateCcw,
  Type,
  X,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"

type QuickToolbarProps = {
  element: EditableElementDef
  text: string
  style: ElementStyle
  palette: string[]
  anchor: { top: number; left: number }
  onStyleChange: (patch: Partial<ElementStyle>, field: string) => void
  onReset: () => void
  onTextChange: (value: string) => void
  onClose: () => void
}

const ALIGN_OPTIONS: Array<{
  value: ElementAlignment
  label: string
  icon: typeof AlignLeft
}> = [
  { value: "left", label: "Alinhar à esquerda", icon: AlignLeft },
  { value: "center", label: "Centrar", icon: AlignCenter },
  { value: "right", label: "Alinhar à direita", icon: AlignRight },
]

function defaultFont(element: EditableElementDef): ElementFont {
  return element.kind === "heading" || element.kind === "brand"
    ? "display"
    : "body"
}

function defaultWeight(element: EditableElementDef): number {
  return element.kind === "heading" || element.kind === "brand" ? 600 : 400
}

export default function QuickToolbar({
  element,
  text,
  style,
  palette,
  anchor,
  onStyleChange,
  onReset,
  onTextChange,
  onClose,
}: QuickToolbarProps) {
  const [editing, setEditing] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const supportsText = element.key !== "header.brand"
  const size = style.font_size ?? element.defaultSize
  const weight = style.weight ?? defaultWeight(element)
  const font = style.font ?? defaultFont(element)
  const align = style.align
  const isBold = weight >= 600
  const hasOverrides = Object.keys(style).length > 0

  useEffect(() => {
    if (!editing) return
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [editing])

  const stopBubbling = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
  }

  const stepSize = (delta: number) => {
    onStyleChange(
      { font_size: Math.min(120, Math.max(8, size + delta)) },
      "font_size"
    )
  }

  return (
    <div
      ref={rootRef}
      role="toolbar"
      aria-label={`Edição rápida de ${element.label}`}
      className="shop-quick-toolbar"
      style={{ top: anchor.top, left: anchor.left }}
      onClick={stopBubbling}
      onPointerDown={stopBubbling}
      onMouseDown={stopBubbling}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === "Escape") {
          event.stopPropagation()
          if (editing) setEditing(false)
          else onClose()
        }
      }}
    >
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#2f66f5]" />
        <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-[#17211c]">
          {element.label}
        </span>
        {supportsText && (
          <button
            type="button"
            aria-label={editing ? "Fechar edição de texto" : "Editar texto"}
            aria-pressed={editing}
            title="Editar texto"
            onClick={() => setEditing((value) => !value)}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              editing
                ? "bg-[#eef3ff] text-[#2f66f5]"
                : "text-[#5b665f] hover:bg-[#f1f4f1] hover:text-[#17211c]"
            }`}
          >
            <PencilLine className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          aria-label="Repor estilos do elemento"
          title="Repor estilos"
          disabled={!hasOverrides}
          onClick={onReset}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5b665f] transition-colors hover:bg-[#f1f4f1] hover:text-[#17211c] disabled:cursor-not-allowed disabled:opacity-35"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="Fechar barra de edição rápida"
          title="Fechar"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5b665f] transition-colors hover:bg-[#f1f4f1] hover:text-[#17211c]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {editing && supportsText && (
        <div className="mt-2">
          <label className="sr-only" htmlFor={`shop-el-text-${element.key}`}>
            Texto de {element.label}
          </label>
          <input
            ref={inputRef}
            id={`shop-el-text-${element.key}`}
            type="text"
            value={text}
            maxLength={element.maxLength}
            placeholder="Escreva o texto…"
            onChange={(event) => onTextChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "Escape") {
                event.preventDefault()
                setEditing(false)
              }
            }}
            className="h-9 w-full rounded-lg border border-[#d5dbd5] bg-white px-2.5 text-[12px] text-[#17211c] outline-none transition focus:border-[#2f66f5] focus:ring-[3px] focus:ring-[#2f66f5]/15"
          />
          <p className="mt-1 text-right text-[9.5px] tabular-nums text-[#8b958e]">
            {text.length}/{element.maxLength}
          </p>
        </div>
      )}

      <div className="mt-2 flex items-center gap-1.5">
        <div className="flex items-center rounded-lg border border-[#e3e8e3] bg-[#f7f9f6] p-0.5">
          {ALIGN_OPTIONS.map((option) => {
            const Icon = option.icon
            const active = align === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-label={option.label}
                aria-pressed={active}
                title={option.label}
                onClick={() =>
                  onStyleChange(
                    { align: active ? undefined : option.value },
                    "align"
                  )
                }
                className={`flex h-7 w-8 items-center justify-center rounded-md transition-colors ${
                  active
                    ? "bg-white text-[#2f66f5] shadow-[0_1px_3px_rgba(23,33,28,0.16)]"
                    : "text-[#5b665f] hover:text-[#17211c]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            )
          })}
        </div>

        <div className="flex items-center rounded-lg border border-[#e3e8e3] bg-[#f7f9f6] p-0.5">
          <button
            type="button"
            aria-label="Diminuir tamanho"
            title="Diminuir tamanho"
            disabled={size <= 8}
            onClick={() => stepSize(-1)}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#5b665f] transition-colors hover:bg-white hover:text-[#17211c] disabled:opacity-35"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="min-w-[42px] text-center text-[11px] font-semibold tabular-nums text-[#17211c]">
            {size}px
          </span>
          <button
            type="button"
            aria-label="Aumentar tamanho"
            title="Aumentar tamanho"
            disabled={size >= 120}
            onClick={() => stepSize(1)}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#5b665f] transition-colors hover:bg-white hover:text-[#17211c] disabled:opacity-35"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>

        <button
          type="button"
          aria-label="Negrito"
          aria-pressed={isBold}
          title="Negrito"
          onClick={() =>
            onStyleChange({ weight: isBold ? 400 : 700 }, "weight")
          }
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
            isBold
              ? "border-[#cfdcff] bg-[#eef3ff] text-[#2f66f5]"
              : "border-[#e3e8e3] bg-white text-[#5b665f] hover:text-[#17211c]"
          }`}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          aria-label={
            font === "display"
              ? "Usar tipografia de texto corrido"
              : "Usar tipografia de título"
          }
          aria-pressed={font === "display"}
          title={font === "display" ? "Fonte de título" : "Fonte de texto"}
          onClick={() =>
            onStyleChange(
              { font: font === "display" ? "body" : "display" },
              "font"
            )
          }
          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[10.5px] font-semibold transition-colors ${
            style.font
              ? "border-[#cfdcff] bg-[#eef3ff] text-[#2f66f5]"
              : "border-[#e3e8e3] bg-white text-[#5b665f] hover:text-[#17211c]"
          }`}
        >
          <Type className="h-3.5 w-3.5" />
          {font === "display" ? "Título" : "Texto"}
        </button>

        <button
          type="button"
          aria-label="Maiúsculas"
          aria-pressed={Boolean(style.uppercase)}
          title="Maiúsculas"
          onClick={() =>
            onStyleChange(
              { uppercase: style.uppercase ? undefined : true },
              "uppercase"
            )
          }
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
            style.uppercase
              ? "border-[#cfdcff] bg-[#eef3ff] text-[#2f66f5]"
              : "border-[#e3e8e3] bg-white text-[#5b665f] hover:text-[#17211c]"
          }`}
        >
          <CaseUpper className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2 flex items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8b958e]">
          Cor
        </span>
        <div className="flex flex-1 items-center gap-1">
          {palette.map((color) => {
            const active =
              (style.color ?? "").toUpperCase() === color.toUpperCase()
            return (
              <button
                key={color}
                type="button"
                aria-label={`Aplicar cor ${color}`}
                aria-pressed={active}
                title={color}
                onClick={() =>
                  onStyleChange({ color: active ? undefined : color }, "color")
                }
                className={`relative flex h-6 w-6 items-center justify-center rounded-full border border-black/10 transition-transform hover:scale-110 ${
                  active ? "ring-2 ring-[#2f66f5] ring-offset-1" : ""
                }`}
                style={{ backgroundColor: color }}
              >
                {active && (
                  <Check className="h-3 w-3 text-white mix-blend-difference" />
                )}
              </button>
            )
          })}
        </div>
        <label className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-[#e3e8e3] bg-white px-2 text-[10.5px] font-semibold text-[#5b665f] transition-colors hover:text-[#17211c]">
          <input
            type="color"
            aria-label="Cor personalizada"
            value={style.color ?? "#2f66f5"}
            onChange={(event) =>
              onStyleChange({ color: event.target.value.toUpperCase() }, "color")
            }
            className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
          />
          Personalizada
        </label>
      </div>
    </div>
  )
}
