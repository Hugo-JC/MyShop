import { STOREFRONT_BASE_URL } from "../lib/design-tokens"
import { ADMIN_LOGO_URL } from "./sidebar-brand"

const storefrontUrl = STOREFRONT_BASE_URL.replace(/\/+$/, "")

export function LoginChrome() {
  return (
    <>
      <a className="myshop-login-brand" href={storefrontUrl} aria-label="MyShop — loja online">
        <img
          className="myshop-login-brand-mark"
          src={ADMIN_LOGO_URL}
          alt=""
          width={38}
          height={38}
        />
        <span className="myshop-login-brand-word" aria-hidden="true">
          MyShop
        </span>
      </a>
      <footer className="myshop-login-help">
        <a className="myshop-login-help-link" href={`${storefrontUrl}/contact`}>
          Precisa de ajuda?
        </a>
        <p>
          Ao iniciares sessão concordas com os{" "}
          <a href={`${storefrontUrl}/terms`}>Termos</a> e a{" "}
          <a href={`${storefrontUrl}/privacy`}>Política de Privacidade</a> da MyShop.
        </p>
      </footer>
    </>
  )
}
