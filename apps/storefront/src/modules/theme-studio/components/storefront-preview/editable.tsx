"use client"

import type { EditableElementKey } from "@lib/theme-engine/elements"
import { PencilLine } from "lucide-react"
import {
  createContext,
  useCallback,
  useContext,
  type CSSProperties,
  type ElementType,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react"
import type { PreviewSection } from "./types"

export type EditableContextValue = {
  editable: boolean
  selectedSection: PreviewSection | null
  selectedElement: EditableElementKey | null
  onSelectSection?: (section: PreviewSection) => void
  onSelectElement?: (key: EditableElementKey | null) => void
  registerElementRef?: (key: EditableElementKey, node: HTMLElement | null) => void
}

export const EditableContext = createContext<EditableContextValue>({
  editable: false,
  selectedSection: null,
  selectedElement: null,
})

export function EditableSection({
  id,
  label,
  children,
  className = "",
}: {
  id: PreviewSection
  label: string
  children: ReactNode
  className?: string
}) {
  const ctx = useContext(EditableContext)

  if (!ctx.editable) {
    return <div className={className}>{children}</div>
  }

  const selected = ctx.selectedSection === id

  return (
    <div
      className={`shop-edit-region ${selected ? "is-selected" : ""} ${className}`}
      data-section={id}
      role="group"
      tabIndex={0}
      aria-label={`Editar ${label}`}
      onClick={(event: MouseEvent<HTMLDivElement>) => {
        event.stopPropagation()
        ctx.onSelectElement?.(null)
        ctx.onSelectSection?.(id)
      }}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          event.stopPropagation()
          ctx.onSelectSection?.(id)
        }
      }}
    >
      {children}
      {selected && (
        <button
          type="button"
          className="shop-edit-label"
          onClick={(event) => {
            event.stopPropagation()
            ctx.onSelectSection?.(id)
          }}
        >
          <PencilLine className="h-3 w-3" strokeWidth={2.4} />
          {label}
        </button>
      )}
    </div>
  )
}

export function EditableElement({
  element,
  label,
  as = "span",
  className = "",
  style,
  children,
  title,
}: {
  element: EditableElementKey
  label: string
  as?: ElementType
  className?: string
  style?: CSSProperties
  children: ReactNode
  title?: string
}) {
  const ctx = useContext(EditableContext)
  const Tag = as as ElementType
  const registerRef = ctx.registerElementRef
  const setElementRef = useCallback(
    (node: HTMLElement | null) => {
      registerRef?.(element, node)
    },
    [element, registerRef]
  )

  if (!ctx.editable) {
    return (
      <Tag className={className} style={style}>
        {children}
      </Tag>
    )
  }

  const selected = ctx.selectedElement === element

  return (
    <Tag
      ref={setElementRef}
      data-el-label={label}
      data-editable-element={element}
      title={title}
      tabIndex={0}
      role="button"
      aria-label={`Personalizar ${label}`}
      aria-pressed={selected}
      className={`shop-el is-editable ${
        selected ? "is-selected-element" : ""
      } ${className}`}
      style={style}
      onClick={(event: MouseEvent<HTMLElement>) => {
        event.stopPropagation()
        ctx.onSelectElement?.(element)
      }}
      onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          event.stopPropagation()
          ctx.onSelectElement?.(element)
        }
      }}
    >
      {children}
    </Tag>
  )
}
