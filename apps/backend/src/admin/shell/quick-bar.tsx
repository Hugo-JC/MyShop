import { useEffect, useRef, useState } from "react"
import {
  Percent,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Users,
} from "../components/icons"

/** Navigate inside the admin SPA without a full reload. */
function navigate(href: string) {
  window.history.pushState({}, "", href)
  window.dispatchEvent(new PopStateEvent("popstate"))
}

/** Opens Medusa's own command search (same as the rail's "Pesquisar ⌘K"). */
function openSearch() {
  const trigger = document.querySelector<HTMLButtonElement>(
    "#medusa aside nav > div > div > div:first-child > button"
  )
  if (trigger) {
    trigger.click()
    return
  }
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true })
  )
}

const CREATE_ITEMS = [
  { label: "Produto", href: "/app/products/create", Icon: Tag },
  { label: "Encomenda em rascunho", href: "/app/draft-orders/create", Icon: ShoppingBag },
  { label: "Cliente", href: "/app/customers/create", Icon: Users },
  { label: "Promoção", href: "/app/promotions/create", Icon: Percent },
]

const isMac =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

/** True while a modal (command palette, focus modal, prompt) is open. */
const useModalOpen = () => {
  const [modal, setModal] = useState(false)
  useEffect(() => {
    const check = () =>
      setModal(
        !!document.querySelector(
          '[cmdk-input], [role="alertdialog"], [role="dialog"][data-state="open"]:not(:has(aside))'
        )
      )
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state", "role"],
    })
    return () => mo.disconnect()
  }, [])
  return modal
}

export const QuickBar = () => {
  const [open, setOpen] = useState(false)
  const modalOpen = useModalOpen()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  if (modalOpen) return null

  return (
    <div ref={ref} className="myshop-quick-bar" role="toolbar" aria-label="Ações rápidas">
      <button type="button" className="myshop-quick-bar__search" onClick={openSearch}>
        <span className="myshop-quick-bar__mark" aria-hidden="true">
          <Sparkles width={15} height={15} />
        </span>
        <span>Pesquisar ou ir para…</span>
        <kbd className="myshop-quick-bar__kbd">{isMac ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      <span className="myshop-quick-bar__divider" aria-hidden="true" />
      <button
        type="button"
        className="myshop-quick-bar__icon"
        aria-label="Pesquisar"
        title="Pesquisar"
        onClick={openSearch}
      >
        <Search width={18} height={18} />
      </button>
      <button
        type="button"
        className="myshop-quick-bar__icon"
        aria-label="Criar"
        title="Criar"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Plus width={18} height={18} />
      </button>
      {open && (
        <div className="myshop-quick-menu" role="menu" aria-label="Criar">
          <p className="myshop-quick-menu__title">Criar</p>
          {CREATE_ITEMS.map(({ label, href, Icon }) => (
            <button
              key={href}
              type="button"
              role="menuitem"
              className="myshop-quick-menu__item"
              onClick={() => {
                setOpen(false)
                navigate(href)
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
