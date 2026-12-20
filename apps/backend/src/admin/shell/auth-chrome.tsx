/** Brand mark (top-left) and help/legal footer for the login, invite and
 *  reset-password screens, rendered into their own containers. */
export const AuthBrand = () => (
  <a className="myshop-auth-brand" href="/app/login" aria-label="MyShop">
    <span className="myshop-auth-brand__mark" aria-hidden="true">
      M
    </span>
    <span>myshop</span>
  </a>
)

export const AuthFooter = () => (
  <footer className="myshop-auth-footer">
    <p className="myshop-auth-footer__help">MyShop Admin</p>
    <p>Gestão comercial unificada em Kwanza (AOA) · © {new Date().getFullYear()} MyShop</p>
  </footer>
)
