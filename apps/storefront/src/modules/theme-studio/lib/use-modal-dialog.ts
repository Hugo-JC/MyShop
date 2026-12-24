"use client"

import { useEffect, useRef, type RefObject } from "react"

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
].join(", ")

type ModalDialogOptions = {
  /** Quando falso, Escape não fecha o diálogo (ex.: operação em curso). */
  dismissible?: boolean
  /** Elemento que deve receber o foco ao abrir (por omissão, o próprio diálogo). */
  initialFocus?: RefObject<HTMLElement | null>
}

/**
 * Comportamento comum a todos os diálogos do estúdio: foco inicial, Tab preso
 * dentro do diálogo, Escape para fechar e devolução do foco ao fechar.
 */
export function useModalDialog<T extends HTMLElement = HTMLDivElement>(
  onClose: () => void,
  { dismissible = true, initialFocus }: ModalDialogOptions = {}
): RefObject<T | null> {
  const dialogRef = useRef<T>(null)
  const onCloseRef = useRef(onClose)
  const dismissibleRef = useRef(dismissible)
  const initialFocusRef = useRef(initialFocus)

  useEffect(() => {
    onCloseRef.current = onClose
    dismissibleRef.current = dismissible
    initialFocusRef.current = initialFocus
  })

  useEffect(() => {
    const dialog = dialogRef.current
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    const target =
      initialFocusRef.current?.current ??
      dialog?.querySelector<HTMLElement>("[data-autofocus], [autofocus]") ??
      dialog
    target?.focus({ preventScroll: true })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (dismissibleRef.current) onCloseRef.current()
        return
      }
      if (event.key !== "Tab" || !dialog) return

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((node) => node.getClientRects().length > 0)

      if (focusable.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      const inside = Boolean(active && dialog.contains(active))

      if (event.shiftKey) {
        if (!inside || active === first || active === dialog) {
          event.preventDefault()
          last.focus()
        }
      } else if (!inside || active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])

  return dialogRef
}
