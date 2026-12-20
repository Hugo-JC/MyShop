import { STOREFRONT_BASE_URL } from "../lib/design-tokens"

const storefrontUrl = STOREFRONT_BASE_URL.replace(/\/+$/, "")

export function LoginChrome() {
  return (
    <>
      <a className="myshop-login-brand" href={storefrontUrl} aria-label="MyShop — loja online">
        <span className="myshop-login-brand-mark" aria-hidden="true">
          M
        </span>
        <span className="myshop-login-brand-word" aria-hidden="true">
          myshop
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
