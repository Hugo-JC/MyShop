import { ADMIN_LOGO_URL } from "./sidebar-brand"

/** Brand mark (top-left) and help/legal footer for the invite and
 *  reset-password screens, rendered into their own containers. */
export const AuthBrand = () => (
  <a className="myshop-auth-brand" href="/app/login" aria-label="MyShop">
    <img
      className="myshop-auth-brand__mark"
      src={ADMIN_LOGO_URL}
      alt=""
      width={34}
      height={34}
    />
    <span>MyShop</span>
  </a>
)

export const AuthFooter = () => (
  <footer className="myshop-auth-footer">
    <p className="myshop-auth-footer__help">MyShop Admin</p>
    <p>Gestão comercial unificada em Kwanza (AOA) · © {new Date().getFullYear()} MyShop</p>
  </footer>
)
