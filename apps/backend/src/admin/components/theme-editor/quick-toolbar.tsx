import { useEffect, useRef, useState } from "react"
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CaseUpper,
  Check,
  Italic,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  TextFont,
  X,
} from "../icons"
import type {
  EditableElementDef,
  ElementStyle,
} from "../../lib/theme-elements"

type QuickToolbarProps = {
  element: EditableElementDef
  text: string
  style: ElementStyle
  palette: string[]
  anchor: { top: number; left: number; placement: "below" | "above" }
  startEditing?: boolean
  onStyleChange: (patch: Partial<ElementStyle>) => void
  onReset: () => void
  onTextChange: (value: string) => void
  onClose: () => void
}

const ALIGN_OPTIONS = [
  { value: "left", label: "Alinhar à esquerda", Icon: AlignLeft },
  { value: "center", label: "Centrar", Icon: AlignCenter },
  { value: "right", label: "Alinhar à direita", Icon: AlignRight },
] as const

const isDisplayKind = (el: EditableElementDef) =>
  el.kind === "heading" || el.kind === "brand"

/**
 * Floating quick-edit bar that opens right under the clicked element:
 * text, typeface, size, weight, style, alignment and colour in one row.
 */
export const QuickToolbar = ({
  element,
  text,
  style,
  palette,
  anchor,
  startEditing = false,
  onStyleChange,
  onReset,
  onTextChange,
  onClose,
}: QuickToolbarProps) => {
  const [editing, setEditing] = useState(startEditing)
  const [colorsOpen, setColorsOpen] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setEditing(startEditing)
    setColorsOpen(false)
  }, [element.key, startEditing])

  useEffect(() => {
    if (!editing) return
    const node = inputRef.current
    if (!node) return
    node.focus()
    node.setSelectionRange(node.value.length, node.value.length)
  }, [editing])

  const supportsText = element.key !== "header.brand"
  const size = style.font_size ?? element.defaultSize
  const weight = style.weight ?? (isDisplayKind(element) ? 600 : 400)
  const font = style.font ?? (isDisplayKind(element) ? "display" : "body")
  const isBold = weight >= 600
  const hasOverrides = Object.keys(style).length > 0
  const isButton = element.kind === "button" || element.kind === "badge"
  const currentColor = style.color ?? null

  const step = (delta: number) =>
    onStyleChange({ font_size: Math.min(120, Math.max(8, size + delta)) })

  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation()

  return (
    <div
      role="toolbar"
      aria-label={`Edição rápida: ${element.label}`}
      className="msp-qt"
      data-placement={anchor.placement}
      style={{ top: anchor.top, left: anchor.left }}
      onClick={stop}
      onPointerDown={stop}
      onPointerMove={stop}
      onDoubleClick={stop}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === "Escape") {
          event.preventDefault()
          if (colorsOpen) setColorsOpen(false)
          else if (editing) setEditing(false)
          else onClose()
        }
      }}
    >
      <div className="msp-qt__row">
        <span className="msp-qt__name" title={element.label}>
          {element.label}
        </span>
        <span className="msp-qt__sep" aria-hidden="true" />

        {supportsText && (
          <button
            type="button"
            className="msp-qt__btn"
            aria-label="Editar texto"
            aria-pressed={editing}
            title="Editar texto (duplo clique)"
            onClick={() => setEditing((v) => !v)}
          >
            <Pencil width={16} height={16} />
          </button>
        )}

        <button
          type="button"
          className="msp-qt__btn msp-qt__btn--text"
          aria-label={font === "display" ? "Mudar para fonte de texto" : "Mudar para fonte de título"}
          aria-pressed={Boolean(style.font)}
          title={font === "display" ? "Fonte de título" : "Fonte de texto"}
          onClick={() => onStyleChange({ font: font === "display" ? "body" : "display" })}
        >
          <TextFont width={16} height={16} />
          <span>{font === "display" ? "Título" : "Texto"}</span>
        </button>

        <div className="msp-qt__stepper" role="group" aria-label="Tamanho do texto">
          <button type="button" aria-label="Diminuir tamanho" title="Diminuir" disabled={size <= 8} onClick={() => step(-1)}>
            <Minus width={14} height={14} />
          </button>
          <span className="msp-qt__size" aria-live="polite">{size}</span>
          <button type="button" aria-label="Aumentar tamanho" title="Aumentar" disabled={size >= 120} onClick={() => step(1)}>
            <Plus width={14} height={14} />
          </button>
        </div>

        <span className="msp-qt__sep" aria-hidden="true" />

        <button type="button" className="msp-qt__btn" aria-label="Negrito" aria-pressed={isBold} title="Negrito" onClick={() => onStyleChange({ weight: isBold ? 400 : 700 })}>
          <Bold width={16} height={16} />
        </button>
        <button type="button" className="msp-qt__btn" aria-label="Itálico" aria-pressed={Boolean(style.italic)} title="Itálico" onClick={() => onStyleChange({ italic: style.italic ? undefined : true })}>
          <Italic width={16} height={16} />
        </button>
        <button type="button" className="msp-qt__btn" aria-label="Maiúsculas" aria-pressed={Boolean(style.uppercase)} title="Maiúsculas" onClick={() => onStyleChange({ uppercase: style.uppercase ? undefined : true })}>
          <CaseUpper width={16} height={16} />
        </button>

        {!isButton && (
          <>
            <span className="msp-qt__sep" aria-hidden="true" />
            {ALIGN_OPTIONS.map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                className="msp-qt__btn"
                aria-label={label}
                aria-pressed={style.align === value}
                title={label}
                onClick={() => onStyleChange({ align: style.align === value ? undefined : value })}
              >
                <Icon width={16} height={16} />
              </button>
            ))}
          </>
        )}

        <span className="msp-qt__sep" aria-hidden="true" />

        <button
          type="button"
          className="msp-qt__btn msp-qt__color"
          aria-label={isButton ? "Cor do botão" : "Cor do texto"}
          aria-expanded={colorsOpen}
          title={isButton ? "Cor do botão" : "Cor do texto"}
          onClick={() => setColorsOpen((v) => !v)}
        >
          <span
            className="msp-qt__chip"
            data-empty={currentColor ? undefined : "true"}
            style={currentColor ? { backgroundColor: currentColor } : undefined}
          />
        </button>

        <button type="button" className="msp-qt__btn" aria-label="Repor estilos do elemento" title="Repor" disabled={!hasOverrides} onClick={onReset}>
          <RotateCcw width={16} height={16} />
        </button>
        <button type="button" className="msp-qt__btn" aria-label="Fechar edição rápida" title="Fechar (Esc)" onClick={onClose}>
          <X width={16} height={16} />
        </button>
      </div>

      {colorsOpen && (
        <div className="msp-qt__panel" role="group" aria-label="Cores do tema">
          {palette.map((color) => {
            const active = (currentColor ?? "").toUpperCase() === color.toUpperCase()
            return (
              <button
                key={color}
                type="button"
                className="msp-qt__swatch"
                aria-label={`Aplicar ${color}`}
                aria-pressed={active}
                title={color}
                style={{ backgroundColor: color }}
                onClick={() => onStyleChange({ color: active ? undefined : color.toUpperCase() })}
              >
                {active && <Check width={12} height={12} />}
              </button>
            )
          })}
          <label className="msp-qt__custom" title="Cor personalizada">
            <input
              type="color"
              aria-label="Cor personalizada"
              value={currentColor ?? "#2C6ECB"}
              onChange={(e) => onStyleChange({ color: e.target.value.toUpperCase() })}
            />
            <span>Outra</span>
          </label>
        </div>
      )}

      {editing && supportsText && (
        <div className="msp-qt__panel msp-qt__panel--text">
          <textarea
            ref={inputRef}
            rows={element.maxLength > 80 ? 3 : 1}
            value={text}
            maxLength={element.maxLength}
            aria-label={`Texto de ${element.label}`}
            placeholder="Escreva o texto…"
            onChange={(e) => onTextChange(e.target.value.replace(/\n/g, " "))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                setEditing(false)
              }
            }}
          />
          <span className="msp-qt__count">
            {text.length}/{element.maxLength}
          </span>
        </div>
      )}
    </div>
  )
}
