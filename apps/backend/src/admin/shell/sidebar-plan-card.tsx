import { useEffect, useRef, useState } from "react"
import {
  Bell,
  BookOpen,
  Changelog,
  Check,
  ChevronRight,
  Code,
  LogOut,
  Palette,
  Monitor,
  Moon,
  PlusCircle,
  Store,
  Sun,
  UserCircle,
  Users,
} from "../components/icons"
import {
  readActiveStoreId,
  subscribeActiveStoreChange,
  syncActiveStoreWithServer,
} from "../lib/active-store"

const PRO_PRICE_LABEL = "2.500 Kz"
const PLAN_HREF = "/app/planos"
const DOCS_HREF = "https://docs.medusajs.com/user-guide"
const CHANGELOG_HREF = "https://medusajs.com/changelog/"
const PROMO_LABEL = "Hobby com 50% de desconto"
const PROMO_DETAIL = "14 dias grátis"

/* Same storage key and <html> classes as Medusa's ThemeProvider */
const THEME_KEY = "medusa_admin_theme"
type ThemeOption = "light" | "dark" | "system"
const THEMES: Array<{ value: ThemeOption; label: string; Icon: typeof Sun }> = [
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Escuro", Icon: Moon },
  { value: "system", label: "Sistema", Icon: Monitor },
]

function readTheme(): ThemeOption {
  const saved = window.localStorage.getItem(THEME_KEY)
  return saved === "light" || saved === "dark" ? saved : "system"
}

function applyTheme(theme: ThemeOption) {
  window.localStorage.setItem(THEME_KEY, theme)
  const value =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme
  const html = document.documentElement
  html.classList.remove(value === "light" ? "dark" : "light")
  html.classList.add(value)
  html.style.colorScheme = value
}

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
  const [account, setAccount] = useState<Account>({
    storeName: "A minha loja",
    userName: "",
    email: "",
  })
  const [activeStoreId, setActiveStoreIdState] = useState<string>(() =>
    readActiveStoreId()
  )

  useEffect(() => {
    void syncActiveStoreWithServer()
  }, [])

  useEffect(() => {
    return subscribeActiveStoreChange((nextStoreId) => {
      setActiveStoreIdState(nextStoreId)
    })
  }, [])

  useEffect(() => {
    let alive = true
    Promise.all([
      getJson<{ stores?: Array<{ id?: string; name?: string }> }>(
        "/admin/mystore/stores"
      ),
      getJson<{
        user?: { first_name?: string | null; last_name?: string | null; email?: string }
      }>("/admin/users/me"),
    ]).then(([mystoreRes, me]) => {
      if (!alive) return
      const stores = mystoreRes?.stores ?? []
      const active =
        stores.find((s) => s.id === activeStoreId) ?? stores[0] ?? null
      const user = me?.user
      const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ")
      setAccount({
        storeName: active?.name || "A minha loja",
        userName: fullName || user?.email?.replace(/@.*/, "") || "",
        email: user?.email ?? "",
      })
    })
    return () => {
      alive = false
    }
  }, [activeStoreId])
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
 * with a notifications bell, a divider, then the promo line and the Pro CTA.
 */
export const SidebarPlanCard = ({ showPlan = true }: { showPlan?: boolean }) => {
  const account = useAccount()
  const [open, setOpen] = useState(false)
  const [themeOpen, setThemeOpen] = useState(false)
  const [theme, setTheme] = useState<ThemeOption>(() => readTheme())
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) setThemeOpen(false)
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
          <button
            type="button"
            role="menuitem"
            className="myshop-account-menu__item"
            onClick={() => go("/app/selecionar-loja")}
          >
            <Store aria-hidden="true" />
            Trocar de loja
          </button>

          <div className="myshop-account-menu__divider" role="separator" />

          <div className="myshop-account-menu__user">
            <span className="myshop-avatar myshop-avatar--user" aria-hidden="true">
              {initials(account.userName || account.email || "?")}
            </span>
            <span className="myshop-account-menu__user-text">
              {account.userName && (
                <span className="myshop-account-menu__user-name">{account.userName}</span>
              )}
              <span className="myshop-account-menu__user-email">{account.email}</span>
            </span>
          </div>
          <button
            type="button"
            role="menuitem"
            className="myshop-account-menu__item"
            onClick={() => go("/app/settings/profile")}
          >
            <UserCircle aria-hidden="true" />
            Definições do perfil
          </button>
          <button
            type="button"
            role="menuitem"
            className="myshop-account-menu__item"
            onClick={() => go("/app/settings/accounts")}
          >
            <Users aria-hidden="true" />
            Gerir contas
          </button>

          <div className="myshop-account-menu__divider" role="separator" />

          <a
            role="menuitem"
            className="myshop-account-menu__item"
            href={DOCS_HREF}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
          >
            <BookOpen aria-hidden="true" />
            Documentação
          </a>
          <a
            role="menuitem"
            className="myshop-account-menu__item"
            href={CHANGELOG_HREF}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
          >
            <Changelog aria-hidden="true" />
            Registo de alterações
          </a>

          <div className="myshop-account-menu__divider" role="separator" />

          <div className="myshop-account-menu__sub" data-open={themeOpen || undefined}>
            <button
              type="button"
              role="menuitem"
              aria-expanded={themeOpen}
              className="myshop-account-menu__item"
              onClick={() => setThemeOpen((v) => !v)}
            >
              <Palette aria-hidden="true" />
              Tema
              <ChevronRight className="myshop-account-menu__chevron" aria-hidden="true" />
            </button>
            {themeOpen && (
              <div className="myshop-account-menu__subitems" role="group" aria-label="Tema">
                {THEMES.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={theme === value}
                    className="myshop-account-menu__item"
                    onClick={() => {
                      applyTheme(value)
                      setTheme(value)
                    }}
                  >
                    <Icon aria-hidden="true" />
                    {label}
                    {theme === value && (
                      <Check className="myshop-account-menu__check" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="myshop-account-menu__divider" role="separator" />

          <button type="button" role="menuitem" className="myshop-account-menu__item" onClick={signOut}>
            <LogOut aria-hidden="true" />
            Terminar sessão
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

      {showPlan && (
        <div className="myshop-plan-card" role="complementary" aria-label="Plano MyShop">
          <p className="myshop-plan-card__title">
            {PROMO_LABEL}
            <span className="myshop-plan-card__detail">{PROMO_DETAIL}</span>
          </p>
          <button type="button" className="myshop-plan-card__cta" onClick={() => navigate(PLAN_HREF)}>
            Assinar o Hobby por {PRO_PRICE_LABEL}
          </button>
        </div>
      )}
    </div>
  )
}
