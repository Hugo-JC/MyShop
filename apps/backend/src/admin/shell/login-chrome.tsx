import { useEffect, useState } from "react"
import { STOREFRONT_BASE_URL } from "../lib/design-tokens"
import { AdminSignupModal } from "./admin-signup-modal"
import { ADMIN_LOGO_URL } from "./sidebar-brand"

const storefrontUrl = STOREFRONT_BASE_URL.replace(/\/+$/, "")

/**
 * IMPORTANTE — TELA DE LOGIN MINIMALISTA (NAO ALTERAR O ESTILO)!
 *
 * A tela de login e propositalmente simples, exatamente como foi definida:
 * apenas o icone do logo (sem o texto "MyShop" escrito, sem retangulo azul,
 * sem slogan e sem cartoes ou widgets extras dentro do formulario).
 * Mantenha apenas o logo e os links discretos de ajuda / criacao de conta.
 */
export function LoginChrome() {
  const [signupOpen, setSignupOpen] = useState(() => {
    if (typeof window === "undefined") return false
    const params = new URLSearchParams(window.location.search)
    return params.get("mode") === "signup" || params.get("register") === "1"
  })

  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search)
      if (params.get("mode") === "signup" || params.get("register") === "1") {
        setSignupOpen(true)
      }
    }
    window.addEventListener("popstate", syncFromUrl)
    return () => window.removeEventListener("popstate", syncFromUrl)
  }, [])

  const openSignup = () => {
    setSignupOpen(true)
    try {
      const url = new URL(window.location.href)
      url.searchParams.set("mode", "signup")
      window.history.replaceState({}, "", url.pathname + url.search)
    } catch {
      // Ignore history API restrictions
    }
  }

  const closeSignup = () => {
    setSignupOpen(false)
    try {
      const url = new URL(window.location.href)
      url.searchParams.delete("mode")
      url.searchParams.delete("register")
      window.history.replaceState({}, "", url.pathname + url.search)
    } catch {
      // Ignore history API restrictions
    }
  }

  return (
    <>
      <a
        className="myshop-login-brand"
        href={storefrontUrl}
        aria-label="Início"
      >
        <img
          className="myshop-login-brand-mark"
          src={ADMIN_LOGO_URL}
          alt=""
          width={38}
          height={38}
        />
      </a>
      <footer className="myshop-login-help">
        <div className="myshop-login-help-actions">
          <button
            type="button"
            className="myshop-login-help-link myshop-login-signup-trigger"
            onClick={openSignup}
          >
            Criar conta
          </button>
          <span className="myshop-login-help-sep" aria-hidden="true">
            ·
          </span>
          <a className="myshop-login-help-link" href={`${storefrontUrl}/contact`}>
            Precisa de ajuda?
          </a>
        </div>
        <p>
          Ao iniciares sessão concordas com os{" "}
          <a href={`${storefrontUrl}/terms`}>Termos</a> e a{" "}
          <a href={`${storefrontUrl}/privacy`}>Política de Privacidade</a>.
        </p>
      </footer>
      <AdminSignupModal open={signupOpen} onClose={closeSignup} />
    </>
  )
}
