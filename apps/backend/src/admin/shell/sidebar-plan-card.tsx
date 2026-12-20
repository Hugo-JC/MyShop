import { useEffect, useRef, useState } from "react"
import { Bell, Code, Crown, HelpCircle, LogOut, PlusCircle } from "../components/icons"

const PRO_PRICE_LABEL = "2.500 Kz"
const PLAN_HREF = "/app/settings/payments"
const HELP_HREF = "https://docs.medusajs.com/user-guide"

/** Navigate inside the admin SPA without a full reload. */
function navigate(href: string) {
  window.history.pushState({}, "", href)
  window.dispatchEvent(new PopStateEvent("popstate"))
}

function initials(value: string) {
  const words = value.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)
  return letters.toUpperCase()
}

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path, { credentials: "include" })
    return res.ok ? ((await res.json()) as T) : null
  } catch {
    return null
  }
}

type Account = { storeName: string; userName: string; email: string }

function useAccount() {
  const [account, setAccount] = useState<Account>({ storeName: "A minha loja", userName: "", email: "" })
  useEffect(() => {
    let alive = true
    Promise.all([
      getJson<{ stores?: Array<{ name?: string }> }>("/admin/stores"),
      getJson<{ user?: { first_name?: string | null; last_name?: string | null; email?: string } }>(
        "/admin/users/me"
      ),
    ]).then(([stores, me]) => {
      if (!alive) return
      const user = me?.user
      const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ")
      setAccount({
        storeName: stores?.stores?.[0]?.name || "A minha loja",
        userName: fullName || user?.email?.replace(/@.*/, "") || "",
        email: user?.email ?? "",
      })
    })
    return () => {
      alive = false
    }
  }, [])
  return account
}

async function signOut() {
  try {
    await fetch("/auth/session", { method: "DELETE", credentials: "include" })
  } finally {
    window.location.href = "/app/login"
  }
}

/** Opens the topbar notifications drawer (same as its bell). */
function openNotifications() {
  document.querySelector<HTMLButtonElement>('#medusa button[aria-label="Notificações"]:not(.myshop-rail-footer__bell)')?.click()
}

/**
 * Bottom of the main rail, Shopify-style: store chip (opens the account menu)
 * with a notifications bell, then the plan line and the Pro CTA.
 */
export const SidebarPlanCard = () => {
  const account = useAccount()
  const [open, setOpen] = useState(false)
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

  const go = (href: string) => {
    setOpen(false)
    navigate(href)
  }

  return (
    <div className="myshop-rail-footer" ref={ref}>
      {open && (
        <div className="myshop-account-menu" role="menu" aria-label="Conta e loja">
          <button
            type="button"
            role="menuitem"
            className="myshop-account-menu__store"
            onClick={() => go("/app/settings/store")}
          >
            <span className="myshop-avatar myshop-avatar--store" aria-hidden="true">
              {initials(account.storeName)}
            </span>
            <span className="myshop-account-menu__store-name">{account.storeName}</span>
            <Code className="myshop-account-menu__trail" aria-hidden="true" />
          </button>
          <button
            type="button"
            role="menuitem"
            className="myshop-account-menu__item"
            onClick={() => go("/app/settings/stores?create=1")}
          >
            <PlusCircle aria-hidden="true" />
            Criar loja
          </button>

          <div className="myshop-account-menu__divider" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="myshop-account-menu__user"
            onClick={() => go("/app/settings/profile")}
          >
            <span className="myshop-avatar myshop-avatar--user" aria-hidden="true">
              {initials(account.userName || account.email || "?")}
            </span>
            <span className="myshop-account-menu__user-text">
              <span className="myshop-account-menu__user-name">{account.userName}</span>
              <span className="myshop-account-menu__user-email">{account.email}</span>
            </span>
          </button>
          <a
            role="menuitem"
            className="myshop-account-menu__item"
            href={HELP_HREF}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
          >
            <HelpCircle aria-hidden="true" />
            Central de ajuda
          </a>
          <button type="button" role="menuitem" className="myshop-account-menu__item" onClick={signOut}>
            <LogOut aria-hidden="true" />
            Sair
          </button>
        </div>
      )}

      <div className="myshop-rail-footer__row">
        <button
          type="button"
          className="myshop-store-chip"
          aria-haspopup="menu"
          aria-expanded={open}
          title={account.storeName}
          onClick={() => setOpen((v) => !v)}
        >
          <span className="myshop-avatar myshop-avatar--store" aria-hidden="true">
            {initials(account.storeName)}
          </span>
          <span className="myshop-store-chip__name">{account.storeName}</span>
        </button>
        <button
          type="button"
          className="myshop-rail-footer__bell"
          aria-label="Abrir notificações"
          title="Notificações"
          onClick={() => {
            setOpen(false)
            openNotifications()
          }}
        >
          <Bell width={18} height={18} />
        </button>
      </div>

      <div className="myshop-plan-card" role="complementary" aria-label="Plano MyShop">
        <p className="myshop-plan-card__title">
          <Crown className="myshop-plan-card__icon" />
          <span>Está no plano Básico</span>
        </p>
        <button type="button" className="myshop-plan-card__cta" onClick={() => navigate(PLAN_HREF)}>
          Assinar o Pro por {PRO_PRICE_LABEL}
        </button>
      </div>
    </div>
  )
}
